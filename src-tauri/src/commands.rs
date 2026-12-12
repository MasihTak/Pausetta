use tauri::{AppHandle, Emitter, State, WebviewWindow};

use crate::autostart::SystemLoginItem;
use crate::reminder_window::{self, CardBounds, ToastStack};
use crate::scheduler::idle::SystemIdleDetector;
use crate::scheduler::service::SchedulerService;
use crate::settings::error::SettingsError;
use crate::settings::model::{CategoryKey, LanguagePreference, PauseKind, Settings};
use crate::settings::repository::SqliteSettingsRepository;
use crate::settings::service::SettingsService;
use crate::tray::{self, SETTINGS_CHANGED_EVENT};

pub type AppSettingsService = SettingsService<SqliteSettingsRepository>;
pub type AppSchedulerService = SchedulerService<SystemIdleDetector>;

#[tauri::command]
pub fn get_settings(service: State<'_, AppSettingsService>) -> Settings {
    service.get()
}

#[tauri::command]
pub fn update_settings(
    app: AppHandle,
    service: State<'_, AppSettingsService>,
    settings: Settings,
) -> Result<Settings, SettingsError> {
    let previous_language = service.get().language;
    let saved = service.update(settings, &SystemLoginItem(&app))?;
    // Only on a change: announcing every save would reload Settings over a change in flight.
    if saved.language != previous_language {
        apply_language(&app, saved.language);
    }
    Ok(saved)
}

/// The settings are already saved, so a part that fails to switch is logged, not returned.
fn apply_language(app: &AppHandle, preference: LanguagePreference) {
    if let Err(error) = tray::set_language(app, preference) {
        log::error!("could not translate the tray menu: {error}");
    }
    if let Err(error) = reminder_window::set_language(app, preference) {
        log::error!("could not retitle the reminders: {error}");
    }
    if let Err(error) = app.emit(SETTINGS_CHANGED_EVENT, ()) {
        log::error!("could not announce the language change: {error}");
    }
}

#[tauri::command]
pub fn pause_reminders(
    service: State<'_, AppSettingsService>,
    kind: PauseKind,
) -> Result<Settings, SettingsError> {
    service.pause(kind)
}

#[tauri::command]
pub fn resume_reminders(service: State<'_, AppSettingsService>) -> Result<Settings, SettingsError> {
    service.resume()
}

// Window commands are async: creating a window from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn close_reminder(window: WebviewWindow) -> Result<(), String> {
    reminder_window::close(&window).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_toast_card_bounds(
    window: WebviewWindow,
    stack: State<'_, ToastStack>,
    bounds: CardBounds,
) {
    stack.set_card(window.label(), bounds);
}

#[tauri::command]
pub async fn snooze_reminder(
    window: WebviewWindow,
    scheduler: State<'_, AppSchedulerService>,
    category: CategoryKey,
) -> Result<(), String> {
    scheduler.snooze(category);
    reminder_window::close(&window).map_err(|error| error.to_string())
}
