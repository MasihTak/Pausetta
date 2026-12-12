//! The texts Rust shows itself: the tray menu, the reminder window's title and the startup
//! error. They live beside the frontend's in `src/locales/` and are compiled into the app.

use serde::Deserialize;

use crate::language::{self, Language};
use crate::settings::model::LanguagePreference;

const ENGLISH: &str = include_str!("../../src/locales/en.json");
const ITALIAN: &str = include_str!("../../src/locales/it.json");

/// A locale file, of which Rust reads only the `native` section.
#[derive(Deserialize)]
struct LocaleFile {
    native: Texts,
}

#[derive(Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Texts {
    pub settings: String,
    pub about: String,
    pub pause: String,
    pub pause_one_hour: String,
    pub pause_today: String,
    pub resume: String,
    pub quit: String,
    pub reminder_window_title: String,
    pub startup_error: String,
}

/// The only way in, so no caller can pick a language on its own.
pub fn texts(preference: LanguagePreference, system: Language) -> Texts {
    let file = match language::effective(preference, system) {
        Language::En => ENGLISH,
        Language::It => ITALIAN,
    };
    serde_json::from_str::<LocaleFile>(file)
        .expect("the embedded locale files are checked by the tests")
        .native
}

#[cfg(test)]
mod tests {
    use super::*;

    fn native_of(file: &str) -> Texts {
        serde_json::from_str::<LocaleFile>(file).unwrap().native
    }

    #[test]
    fn both_files_have_exactly_the_texts_rust_shows() {
        native_of(ENGLISH);
        native_of(ITALIAN);
    }

    #[test]
    fn system_follows_a_supported_system_language() {
        let system = LanguagePreference::System;

        assert_eq!(texts(system, Language::It), native_of(ITALIAN));
        assert_eq!(texts(system, Language::En), native_of(ENGLISH));
    }

    #[test]
    fn an_explicit_choice_wins_over_either_system() {
        for system in [Language::En, Language::It] {
            assert_eq!(texts(LanguagePreference::En, system), native_of(ENGLISH));
            assert_eq!(texts(LanguagePreference::It, system), native_of(ITALIAN));
        }
    }
}
