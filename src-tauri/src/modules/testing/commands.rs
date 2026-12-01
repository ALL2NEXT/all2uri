use super::{
    coordinator::run_test,
    model::{NodeTestRequest, NodeTestResponse},
};

#[tauri::command]
pub(crate) async fn run_node_test(
    app: tauri::AppHandle,
    request: NodeTestRequest,
) -> Result<NodeTestResponse, String> {
    run_test(&app, request).await
}
