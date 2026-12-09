use super::super::model::NodeTestResponse;
use std::time::Duration;
use tokio::{net::TcpStream, time};

pub(in crate::modules::testing) const DEFAULT_LOSS_ATTEMPTS: usize = 10;
pub(in crate::modules::testing) const DEFAULT_LOSS_TIMEOUT_MS: u64 = 1_500;
const MAX_LOSS_ATTEMPTS: usize = 50;
const LOSS_INTERVAL_MS: u64 = 100;

#[derive(Clone, Copy)]
enum AttemptResult {
    Connected,
    Failed,
    TimedOut,
}

struct LossStatistics {
    loss_rate: f64,
    attempts: u32,
    successes: u32,
}

fn calculate_statistics(results: &[AttemptResult]) -> LossStatistics {
    let attempts = results.len() as u32;
    let successes = results
        .iter()
        .filter(|result| matches!(result, AttemptResult::Connected))
        .count() as u32;
    let loss_rate = if attempts == 0 {
        0.0
    } else {
        ((attempts - successes) as f64 / attempts as f64) * 100.0
    };
    LossStatistics {
        loss_rate,
        attempts,
        successes,
    }
}

pub(in crate::modules::testing) async fn test_loss(
    server: &str,
    port: u16,
    attempts: usize,
    timeout_ms: u64,
) -> NodeTestResponse {
    let attempts = attempts.clamp(1, MAX_LOSS_ATTEMPTS);
    let timeout = Duration::from_millis(timeout_ms);
    let mut results = Vec::with_capacity(attempts);

    for attempt in 0..attempts {
        if attempt > 0 {
            time::sleep(Duration::from_millis(LOSS_INTERVAL_MS)).await;
        }
        let result = match time::timeout(timeout, TcpStream::connect((server, port))).await {
            Ok(Ok(stream)) => {
                drop(stream);
                AttemptResult::Connected
            }
            Ok(Err(_)) => AttemptResult::Failed,
            Err(_) => AttemptResult::TimedOut,
        };
        results.push(result);
    }

    let statistics = calculate_statistics(&results);
    NodeTestResponse {
        success: true,
        loss_rate: Some(statistics.loss_rate),
        loss_attempts: Some(statistics.attempts),
        loss_successes: Some(statistics.successes),
        ..NodeTestResponse::default()
    }
}

#[cfg(test)]
mod tests {
    use super::{AttemptResult, calculate_statistics};

    #[test]
    fn loss_rate_is_zero_when_every_connection_succeeds() {
        let results = [AttemptResult::Connected; 10];
        let statistics = calculate_statistics(&results);
        assert_eq!(statistics.loss_rate, 0.0);
        assert_eq!(statistics.successes, 10);
        assert_eq!(statistics.attempts, 10);
    }

    #[test]
    fn loss_rate_counts_partial_connection_timeouts() {
        let results = [
            AttemptResult::Connected,
            AttemptResult::TimedOut,
            AttemptResult::Connected,
            AttemptResult::Connected,
            AttemptResult::Failed,
            AttemptResult::Connected,
            AttemptResult::Connected,
            AttemptResult::TimedOut,
            AttemptResult::Connected,
            AttemptResult::Connected,
        ];
        let statistics = calculate_statistics(&results);
        assert_eq!(statistics.loss_rate, 30.0);
        assert_eq!(statistics.successes, 7);
        assert_eq!(statistics.attempts, 10);
    }

    #[test]
    fn loss_rate_is_one_hundred_percent_when_every_connection_times_out() {
        let results = [AttemptResult::TimedOut; 10];
        let statistics = calculate_statistics(&results);
        assert_eq!(statistics.loss_rate, 100.0);
        assert_eq!(statistics.successes, 0);
        assert_eq!(statistics.attempts, 10);
    }
}
