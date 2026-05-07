use chrono::{DateTime, Duration, Utc};

#[cfg_attr(not(test), allow(dead_code))]
pub fn reminder_after_minutes(now: DateTime<Utc>, minutes: i64) -> DateTime<Utc> {
    now + Duration::minutes(minutes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calculates_thirty_minute_reminder() {
        let now = "2026-05-06T10:00:00Z"
            .parse::<DateTime<Utc>>()
            .unwrap();
        let remind_at = reminder_after_minutes(now, 30);
        assert_eq!(remind_at.to_rfc3339(), "2026-05-06T10:30:00+00:00");
    }
}
