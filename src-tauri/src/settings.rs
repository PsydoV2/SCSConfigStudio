//! App settings, stored as `settings.json` in the same folder the Electron version used.

use std::{collections::BTreeMap, fs, path::PathBuf, sync::Mutex};

use serde::{Deserialize, Serialize, de::DeserializeOwned};
use serde_json::Value;
use tauri::{AppHandle, Manager, State, Theme};

use crate::paths::{self, GameId};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemePreference {
    System,
    Dark,
    Light,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub theme: ThemePreference,
    pub last_game: GameId,
    pub onboarding_done: bool,
    pub custom_paths: BTreeMap<GameId, PathBuf>,
    pub close_to_tray: bool,
    pub zoom: f64,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: ThemePreference::System,
            last_game: GameId::Ets2,
            onboarding_done: false,
            custom_paths: BTreeMap::new(),
            close_to_tray: true,
            zoom: 1.0,
        }
    }
}

pub fn clamp_zoom(factor: f64) -> f64 {
    if !factor.is_finite() {
        return 1.0;
    }
    ((factor * 100.0).round() / 100.0).clamp(0.8, 2.0)
}

fn assign<T: DeserializeOwned>(target: &mut T, source: &Value, key: &str) {
    if let Some(v) = source.get(key).and_then(|v| T::deserialize(v).ok()) {
        *target = v;
    }
}

impl Settings {
    /// Applies the valid fields of `patch` and ignores the rest. `customPaths` is left out on
    /// purpose: only the file dialog may change which file the app writes to.
    fn merge(&mut self, patch: &Value) {
        assign(&mut self.theme, patch, "theme");
        assign(&mut self.last_game, patch, "lastGame");
        assign(&mut self.onboarding_done, patch, "onboardingDone");
        assign(&mut self.close_to_tray, patch, "closeToTray");
        assign(&mut self.zoom, patch, "zoom");
        self.zoom = clamp_zoom(self.zoom);
    }

    fn from_stored(stored: &Value) -> Self {
        let mut settings = Self::default();
        settings.merge(stored);
        for game in GameId::ALL {
            if let Some(path) = stored["customPaths"][game.key()]
                .as_str()
                .filter(|p| !p.is_empty())
            {
                settings.custom_paths.insert(game, path.into());
            }
        }
        settings
    }
}

pub struct SettingsState(Mutex<Settings>);

fn settings_file(app: &AppHandle) -> Option<PathBuf> {
    Some(
        paths::config_root(app)?
            .join("scsconfigstudio")
            .join("settings.json"),
    )
}

pub fn load(app: &AppHandle) -> SettingsState {
    let stored = settings_file(app)
        .and_then(|file| fs::read(file).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or(Value::Null);
    SettingsState(Mutex::new(Settings::from_stored(&stored)))
}

pub fn get(app: &AppHandle) -> Settings {
    app.state::<SettingsState>().0.lock().unwrap().clone()
}

fn persist(app: &AppHandle, settings: &Settings) -> std::io::Result<()> {
    let file = settings_file(app).ok_or(std::io::ErrorKind::NotFound)?;
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let tmp = file.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec_pretty(settings)?)?;
    fs::rename(tmp, file)
}

pub fn update(app: &AppHandle, change: impl FnOnce(&mut Settings)) -> Settings {
    let state = app.state::<SettingsState>();
    let mut current = state.0.lock().unwrap();
    let previous = current.clone();
    change(&mut current);
    let next = current.clone();
    if next != previous
        && let Err(err) = persist(app, &next)
    {
        eprintln!("[settings] Failed to persist settings: {err}");
    }
    // Setting the theme waits for the main thread, which may need this lock.
    drop(current);
    if next.theme != previous.theme {
        apply_theme(app, next.theme);
    }
    next
}

pub fn apply_theme(app: &AppHandle, theme: ThemePreference) {
    app.set_theme(match theme {
        ThemePreference::System => None,
        ThemePreference::Dark => Some(Theme::Dark),
        ThemePreference::Light => Some(Theme::Light),
    });
}

#[tauri::command]
pub fn get_settings(state: State<SettingsState>) -> Settings {
    state.0.lock().unwrap().clone()
}

#[tauri::command(async)]
pub fn set_settings(app: AppHandle, patch: Value) -> Settings {
    update(&app, |s| s.merge(&patch))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn reads_settings_of_the_electron_version_and_skips_invalid_fields() {
        let s = Settings::from_stored(&json!({
            "theme": "light", "lastGame": "ats", "onboardingDone": "yes",
            "customPaths": { "ets2": "D:\\ets\\config.cfg", "ats": "" },
            "closeToTray": false, "zoom": 9
        }));
        assert_eq!(s.theme, ThemePreference::Light);
        assert_eq!(s.last_game, GameId::Ats);
        assert!(!s.onboarding_done);
        assert!(!s.close_to_tray);
        assert_eq!(s.zoom, 2.0);
        assert_eq!(s.custom_paths.len(), 1);
    }

    #[test]
    fn a_patch_cannot_change_custom_paths() {
        let mut s = Settings::default();
        s.merge(&json!({ "theme": "dark", "customPaths": { "ets2": "C:\\x" } }));
        assert_eq!(s.theme, ThemePreference::Dark);
        assert!(s.custom_paths.is_empty());
    }

    #[test]
    fn stored_format_round_trips() {
        let mut s = Settings::default();
        s.custom_paths.insert(GameId::Ats, "/tmp/config.cfg".into());
        assert_eq!(Settings::from_stored(&serde_json::to_value(&s).unwrap()), s);
    }
}
