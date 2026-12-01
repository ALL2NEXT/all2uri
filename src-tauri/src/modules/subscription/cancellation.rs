use crate::shared::CommandError;
use std::{
    collections::{HashMap, HashSet, VecDeque},
    future::Future,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
};
use tokio::sync::Notify;

const MAX_COMPLETED_REQUEST_IDS: usize = 2048;
const MAX_PENDING_REQUEST_IDS: usize = 4096;

#[derive(Default)]
pub(super) struct FetchCancellation {
    cancelled: AtomicBool,
    notify: Notify,
}

impl FetchCancellation {
    pub(super) fn cancel(&self) {
        if !self.cancelled.swap(true, Ordering::AcqRel) {
            self.notify.notify_one();
        }
    }

    fn is_cancelled(&self) -> bool {
        self.cancelled.load(Ordering::Acquire)
    }

    async fn cancelled(&self) {
        loop {
            let notified = self.notify.notified();
            if self.is_cancelled() {
                return;
            }
            notified.await;
        }
    }
}

#[derive(Default)]
pub(crate) struct FetchCancellationRegistry {
    state: Mutex<FetchCancellationState>,
}

#[derive(Default)]
struct FetchCancellationState {
    active: HashMap<String, Arc<FetchCancellation>>,
    pending: HashSet<String>,
    completed: HashSet<String>,
    completed_order: VecDeque<String>,
}

impl FetchCancellationRegistry {
    fn register(&self, request_id: &str) -> Result<Arc<FetchCancellation>, CommandError> {
        if request_id.trim().is_empty() {
            return Err(CommandError::new(
                "invalid_request_id",
                "取消请求缺少有效的请求 ID。",
            ));
        }
        let mut state = self.state.lock().map_err(|_| {
            CommandError::new("cancellation_unavailable", "无法初始化请求取消状态。")
        })?;
        if state.active.contains_key(request_id) {
            return Err(CommandError::new(
                "duplicate_request_id",
                "请求 ID 已在使用中。",
            ));
        }
        let cancellation = Arc::new(FetchCancellation::default());
        let was_cancelled = state.pending.remove(request_id);
        if was_cancelled {
            cancellation.cancel();
        }
        state.completed.remove(request_id);
        state.completed_order.retain(|id| id != request_id);
        state
            .active
            .insert(request_id.to_string(), cancellation.clone());
        Ok(cancellation)
    }

    pub(super) fn cancel(&self, request_id: &str) -> bool {
        let Ok(mut state) = self.state.lock() else {
            return false;
        };
        let active = state.active.get(request_id).cloned();
        if let Some(cancellation) = active {
            cancellation.cancel();
            return true;
        }
        if state.completed.contains(request_id) || state.pending.len() >= MAX_PENDING_REQUEST_IDS {
            return false;
        }
        state.pending.insert(request_id.to_string())
    }

    fn unregister(&self, request_id: &str, cancellation: &Arc<FetchCancellation>) {
        if let Ok(mut state) = self.state.lock() {
            if state
                .active
                .get(request_id)
                .is_some_and(|current| Arc::ptr_eq(current, cancellation))
            {
                state.active.remove(request_id);
            }
            state.pending.remove(request_id);
            if state.completed.insert(request_id.to_string()) {
                state.completed_order.push_back(request_id.to_string());
            }
            while state.completed_order.len() > MAX_COMPLETED_REQUEST_IDS {
                if let Some(expired) = state.completed_order.pop_front() {
                    state.completed.remove(&expired);
                }
            }
        }
    }
}

pub(super) async fn cancellable<T>(
    cancellation: &FetchCancellation,
    future: impl Future<Output = T>,
) -> Result<T, CommandError> {
    tokio::select! {
        biased;
        _ = cancellation.cancelled() => Err(CommandError::new("cancelled", "订阅请求已取消。")),
        value = future => Ok(value),
    }
}

pub(super) struct RegisteredFetch<'a> {
    registry: &'a FetchCancellationRegistry,
    request_id: &'a str,
    token: Arc<FetchCancellation>,
}

impl FetchCancellationRegistry {
    pub(super) fn track<'a>(
        &'a self,
        request_id: &'a str,
    ) -> Result<RegisteredFetch<'a>, CommandError> {
        Ok(RegisteredFetch {
            registry: self,
            request_id,
            token: self.register(request_id)?,
        })
    }
}

impl RegisteredFetch<'_> {
    pub(super) fn token(&self) -> &FetchCancellation {
        &self.token
    }
}

impl Drop for RegisteredFetch<'_> {
    fn drop(&mut self) {
        self.registry.unregister(self.request_id, &self.token);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cancellation_registry_handles_early_and_late_cancel_messages() {
        let registry = FetchCancellationRegistry::default();
        assert!(registry.cancel("request-1"));
        let token = registry.register("request-1").unwrap();
        assert!(token.is_cancelled());
        registry.unregister("request-1", &token);
        assert!(!registry.cancel("request-1"));
    }

    #[test]
    fn cancellation_registry_resolves_register_race() {
        for _ in 0..100 {
            let registry = Arc::new(FetchCancellationRegistry::default());
            let barrier = Arc::new(std::sync::Barrier::new(3));
            let register_registry = registry.clone();
            let register_barrier = barrier.clone();
            let register = std::thread::spawn(move || {
                register_barrier.wait();
                register_registry.register("racing-request").unwrap()
            });
            let cancel_registry = registry.clone();
            let cancel_barrier = barrier.clone();
            let cancel = std::thread::spawn(move || {
                cancel_barrier.wait();
                cancel_registry.cancel("racing-request")
            });
            barrier.wait();
            let token = register.join().unwrap();
            assert!(cancel.join().unwrap());
            assert!(token.is_cancelled());
            registry.unregister("racing-request", &token);
        }
    }

    #[test]
    fn registration_is_released_when_its_owner_is_dropped() {
        let registry = FetchCancellationRegistry::default();
        {
            let request = registry.track("dropped").unwrap();
            assert!(registry.track("dropped").is_err());
            assert!(registry.cancel("dropped"));
            assert!(request.token().is_cancelled());
        }
        assert!(!registry.cancel("dropped"));
        assert!(!registry.track("dropped").unwrap().token().is_cancelled());
    }
}
