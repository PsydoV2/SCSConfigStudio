//! Where each game keeps its `config.cfg`.

use std::{
    collections::BTreeMap,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::settings;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum GameId {
    Ets2,
    Ats,
}

impl GameId {
    pub const ALL: [Self; 2] = [Self::Ets2, Self::Ats];

    pub fn key(self) -> &'static str {
        match self {
            Self::Ets2 => "ets2",
            Self::Ats => "ats",
        }
    }

    /// Display name, also the name of the game's data folder.
    pub fn name(self) -> &'static str {
        match self {
            Self::Ets2 => "Euro Truck Simulator 2",
            Self::Ats => "American Truck Simulator",
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GamePathInfo {
    path: PathBuf,
    is_custom: bool,
    exists: bool,
}

/// Debug builds can be pointed at a scratch folder, so tests never touch the real game config.
fn test_home() -> Option<PathBuf> {
    if cfg!(debug_assertions) {
        std::env::var_os("SCS_CONFIG_STUDIO_HOME").map(PathBuf::from)
    } else {
        None
    }
}

pub fn config_root(app: &AppHandle) -> Option<PathBuf> {
    test_home().or_else(|| app.path().config_dir().ok())
}

fn game_data_root(app: &AppHandle) -> PathBuf {
    if let Some(home) = test_home() {
        return home;
    }
    let path = app.path();
    let home = path.home_dir().unwrap_or_default();
    if cfg!(target_os = "linux") {
        home.join(".local").join("share")
    } else if cfg!(target_os = "macos") {
        home.join("Library").join("Application Support")
    } else {
        // Honours known-folder redirection, for example to OneDrive.
        path.document_dir()
            .unwrap_or_else(|_| home.join("Documents"))
    }
}

pub fn default_config(app: &AppHandle, game: GameId) -> PathBuf {
    game_data_root(app).join(game.name()).join("config.cfg")
}

/// The path picked by the user if there is one, otherwise the default.
pub fn config(app: &AppHandle, game: GameId) -> PathBuf {
    settings::get(app)
        .custom_paths
        .remove(&game)
        .unwrap_or_else(|| default_config(app, game))
}

pub fn info(app: &AppHandle, game: GameId) -> GamePathInfo {
    let path = config(app, game);
    GamePathInfo {
        is_custom: settings::get(app).custom_paths.contains_key(&game),
        exists: path.is_file(),
        path,
    }
}

pub fn same(a: &Path, b: &Path) -> bool {
    // Collecting the components normalises separators.
    let norm = |p: &Path| {
        let s = p
            .components()
            .collect::<PathBuf>()
            .to_string_lossy()
            .into_owned();
        if cfg!(windows) { s.to_lowercase() } else { s }
    };
    norm(a) == norm(b)
}

#[tauri::command(async)]
pub fn get_paths(app: AppHandle) -> BTreeMap<GameId, GamePathInfo> {
    GameId::ALL
        .into_iter()
        .map(|g| (g, info(&app, g)))
        .collect()
}
