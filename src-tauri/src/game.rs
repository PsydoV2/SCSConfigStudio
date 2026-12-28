//! Tells whether a game is running and starts games through Steam.

use std::{ffi::OsStr, sync::Mutex};

use serde::Serialize;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

use crate::{config::SimpleResult, paths::GameId};

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct RunState {
    pub running: bool,
    /// The check failed. `running` is false then, but writes must still be refused.
    pub unknown: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize)]
pub struct GameStatus {
    ets2: RunState,
    ats: RunState,
}

impl GameStatus {
    pub fn of(self, id: GameId) -> RunState {
        match id {
            GameId::Ets2 => self.ets2,
            GameId::Ats => self.ats,
        }
    }
}

#[derive(Default)]
pub struct GameState(Mutex<GameStatus>);

fn matches(process: &OsStr, id: GameId) -> bool {
    let name = process.to_string_lossy().to_lowercase();
    let game = match id {
        GameId::Ets2 => "eurotrucks2",
        GameId::Ats => "amtrucks",
    };
    if cfg!(windows) {
        name.strip_suffix(".exe") == Some(game)
    } else {
        name.starts_with(game)
    }
}

fn check() -> GameStatus {
    let mut system = System::new();
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    let state = |id| RunState {
        running: system.processes().values().any(|p| matches(p.name(), id)),
        // This app is a process too, so an empty list means the query failed.
        unknown: system.processes().is_empty(),
    };
    GameStatus {
        ets2: state(GameId::Ets2),
        ats: state(GameId::Ats),
    }
}

/// Checks the processes now and tells the window if something changed.
pub fn refresh(app: &AppHandle) -> GameStatus {
    let next = check();
    let previous = std::mem::replace(&mut *app.state::<GameState>().0.lock().unwrap(), next);
    if next != previous {
        let _ = app.emit("game:statusChanged", next);
    }
    next
}

pub fn launch(app: &AppHandle, id: GameId) -> Result<(), String> {
    let steam_id = match id {
        GameId::Ets2 => 227300,
        GameId::Ats => 270880,
    };
    app.opener()
        .open_url(format!("steam://rungameid/{steam_id}"), None::<&str>)
        .map_err(|err| format!("Could not launch via Steam: {err}"))
}

#[tauri::command]
pub fn get_game_status(state: State<GameState>) -> GameStatus {
    *state.0.lock().unwrap()
}

#[tauri::command(async)]
pub fn launch_game(app: AppHandle, game_id: GameId) -> SimpleResult {
    launch(&app, game_id).into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_processes() {
        assert!(!check().ets2.unknown);
    }

    #[test]
    fn matches_the_game_process_only() {
        let exe = if cfg!(windows) {
            "EuroTrucks2.exe"
        } else {
            "eurotrucks2"
        };
        assert!(matches(OsStr::new(exe), GameId::Ets2));
        assert!(!matches(OsStr::new(exe), GameId::Ats));
        assert!(!matches(OsStr::new("steam.exe"), GameId::Ets2));
    }
}
