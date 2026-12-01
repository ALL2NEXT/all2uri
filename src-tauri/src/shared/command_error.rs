use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CommandError {
    code: String,
    message: String,
    status: Option<u16>,
}

impl CommandError {
    pub(crate) fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            status: None,
        }
    }

    pub(crate) fn with_status(
        code: impl Into<String>,
        message: impl Into<String>,
        status: u16,
    ) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            status: Some(status),
        }
    }

    #[cfg(test)]
    pub(crate) fn code(&self) -> &str {
        &self.code
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_status_and_the_legacy_null_status() {
        let error = CommandError::with_status("http_error", "sample network error", 403);
        assert_eq!(
            serde_json::to_value(error).unwrap(),
            crate::shared::wire_fixture("error")
        );
        let error = CommandError::new("invalid_path", "sample");
        assert_eq!(
            serde_json::to_value(error).unwrap(),
            serde_json::json!({
                "code": "invalid_path", "message": "sample", "status": null,
            })
        );
    }
}
