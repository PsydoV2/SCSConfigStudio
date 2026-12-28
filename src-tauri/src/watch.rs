//! Background thread: notices when a config changes on disk or a game starts or stops.

use std::{path::PathBuf, thread, time::Duration};

use tauri::{AppHandle, Emitter, Manager};

use crate::{
    config::{OwnWrites, mtime_ms},
    game,
    paths::{self, GameId},
};

const INTERVAL: Duration = Duration::from_secs(1);
/// Lets a program that is still writing finish first.
const SETTLE: Duration = Duration::from_millis(300);
const GAME_CHECK_EVERY: u32 = 3;

type Snapshot = (PathBuf, Option<(f64, u64)>);

fn snapshot(app: &AppHandle, game: GameId) -> Snapshot {
    let path = paths::config(app, game);
    let stamp = mtime_ms(&path).zip(path.metadata().ok().map(|m| m.len()));
    (path, stamp)
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        let mut known = GameId::ALL.map(|g| snapshot(&app, g));
        for tick in 0u32.. {
            if tick.is_multiple_of(GAME_CHECK_EVERY) {
                game::refresh(&app);
            }
            thread::sleep(INTERVAL);
            for (game, last) in GameId::ALL.into_iter().zip(&mut known) {
                let mut now = snapshot(&app, game);
                if now == *last {
                    continue;
                }
                let path_changed = now.0 != last.0;
                if !path_changed {
                    thread::sleep(SETTLE);
                    now = snapshot(&app, game);
                }
                *last = now;
                let mtime = last.1.map_or(0.0, |(mtime, _)| mtime);
                if !path_changed && !app.state::<OwnWrites>().contains(&last.0, mtime) {
                    let _ = app.emit("watch:configChanged", (game, mtime));
                }
            }
        }
    });
}
