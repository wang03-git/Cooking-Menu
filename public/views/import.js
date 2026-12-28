export function videoForm(state,show){
  show(`<h2>视频导入</h2><form id="video">
    <label>选择短视频 · MP4 / MOV / WebM<input name="clip" type="file" accept="video/mp4,video/quicktime,video/webm,.mov"></label>
    <label>或粘贴公开视频 HTTPS 直链<input type="url" name="clipUrl" placeholder="https://…/video.mp4"></label>
    <small>直链由浏览器访问来源网站，仅抽取画面。需要口播请选本地文件。</small>
    <p>建议 3 分钟、50 MB 以内。在本机提取 10 帧和可解码的口播。仅抽帧模式不提取音频。</p>
    <label>补充说明<textarea name="text" placeholder="可补充菜名、配料用量和关键步骤" maxlength="12000"></textarea></label>
    ${state.ai?'<label><input type="checkbox" name="ai"> 同意将画面、可用音轨和文字发送给 Google Gemini 识别，免费服务可能用于改进产品。</label>':'<p>未配置 Gemini，可抽帧后手填。</p>'}
    <p class="warn" role="status"></p>
    ${state.ai?'<button class="primary">识别视频</button>':''}
    <button class="pill" value="frames">仅抽帧 + 补充文字</button></form>`)
}
