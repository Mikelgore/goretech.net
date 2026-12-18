// Local pilot intake. Persist only reviewed, editable text.
const maxText = 500000
async function wordText(bytes) {
  // Read only the main DOCX part. Ignore images, relationships and embedded files.
  const zip = new DataView(bytes)
  const u16 = p => zip.getUint16(p, true), u32 = p => zip.getUint32(p, true)
  let end = bytes.byteLength - 22
  while (end >= Math.max(0, bytes.byteLength - 65557) && u32(end) !== 0x06054b50) end--
  if (end < 0 || u32(end) !== 0x06054b50) throw Error()
  let entry = u32(end + 16)
  const decoder = new TextDecoder('utf-8',{fatal:true})
  while (entry < end && u32(entry) === 0x02014b50) {
    const len = u16(entry+28)
    const name = decoder.decode(bytes.slice(entry+46,entry+46+len))
    if (name === 'word/document.xml') {
      const method = u16(entry+10), offset = u32(entry+42)
      if (u16(entry+8)&1 || ![0,8].includes(method) || u32(offset)!==0x04034b50) throw Error()
      const start = offset + 30 + u16(offset+26) + u16(offset+28)
      let stream = new Blob([bytes.slice(start,start+u32(entry+20))]).stream()
      if (method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'))
      const reader = stream.getReader()
      let xml = '', size = 0
      for (;;) {
        const {done,value} = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 12000000) { await reader.cancel(); throw Error() }
        xml += decoder.decode(value,{stream:true})
      }
      xml += decoder.decode()
      if (/<!DOCTYPE/i.test(xml)) throw Error()
      const doc = new DOMParser().parseFromString(xml,'application/xml')
      if (doc.querySelector('parsererror')) throw Error()
      return Array.from(doc.getElementsByTagNameNS('*','p'), p =>
        Array.from(p.getElementsByTagNameNS('*','t'), t => t.textContent).join('')
      ).join('\n')
    }
    entry += 46 + len + u16(entry+30) + u16(entry+32)
  }
  throw Error()
}

async function pdfText(bytes) {
  const pdf = await import('./vendor/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs',document.baseURI).href
  const task = pdf.getDocument({data:bytes, isEvalSupported:false, useWasm:false, disableFontFace:true})
  try {
    const doc = await task.promise
    let text = '', empty = []
    for (let i=1; i<=doc.numPages; i++) {
      const page = await doc.getPage(i)
      const {items} = await page.getTextContent()
      const part = items.map(t => t.str + (t.hasEOL?'\n':' ')).join('').trim()
      if (!part) empty.push(i)
      text += part + '\n\n'
      page.cleanup()
      if (text.length > maxText) break
    }
    return {text, warning:empty.length?'No extractable text on pages ' + empty.join(', ') + '. Check for scans.':''}
  } finally { await task.destroy() }
}

function quickAdd() {
  show('Add document', `
    <p class="muted">Use non-sensitive pilot material only. Draft text stays in this browser. Keep the original file separately.</p>
    <form id="quick">
      <div class="box" id="drop" style="border:2px dashed #a4bad9;text-align:center">
        <b>Drop a file here</b>
        <button type="button" style="margin:8px auto" id="browse">Choose file</button>
        <input type="file" id="pick" hidden accept=".pdf,.docx,.txt,.md">
        <small>PDF, Word (.docx), TXT or Markdown · 15 MB max</small>
      </div>
      <label>Document text<textarea name="passage" required maxlength="500000" placeholder="Paste your text here or review the imported text…"></textarea></label>
      <label>Title<input name="heading" maxlength="140" placeholder="Suggested from the file or first line"></label>
      <div role="status" id="feedback"></div>
      <div class="row">
        <button class="primary" id="quickSave">Save draft</button>
        <button type="button" id="full">Full editor</button>
      </div>
      <small>Use the full editor for restricted metadata, owner, source and citations.</small>
    </form>`)
  const form = $('#quick'), body = form.elements.passage, title = form.elements.heading
  const pick = $('#pick'), drop = $('#drop'), feedback = $('#feedback')
  let manual = false, busy = false
  function suggest(name) {
    if (!manual) title.value = (name || body.value.trim().split('\n')[0].replace(/^#+\s*/, '')).slice(0,140)
  }
  title.oninput = () => {manual = !!title.value.trim()}
  body.oninput = () => {if (!manual) suggest(body.dataset.fileTitle)}
  async function loadFiles(files) {
    if (busy) return
    if (files.length !== 1) {feedback.textContent='Choose one file at a time.';return}
    const file = files[0], ext = file.name.split('.').pop().toLowerCase()
    if (!['pdf','docx','txt','md'].includes(ext) || file.size>15000000) {
      feedback.textContent='Choose a supported file up to 15 MB or paste the text.';return
    }
    if (body.value.trim() && !confirm('Replace the text in this form?')) return
    busy = true
    for (const el of form.elements) el.disabled = true
    feedback.textContent = 'Reading file…'
    try {
      const bytes = await file.arrayBuffer()
      const {text,warning} = ext==='pdf' ? await pdfText(bytes) :
        {text:ext==='docx'?await wordText(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
      if (!text.trim() || text.includes('\0')) {feedback.textContent='No readable text. For scans, run OCR first or paste the text.';return}
      if (text.length > maxText) {feedback.textContent='Over 500,000 characters. Paste a shorter section.';return}
      body.value = text.trim()
      body.dataset.fileTitle = file.name.replace(/\.[^.]+$/,'').replaceAll('_',' ').trim()
      suggest(body.dataset.fileTitle)
      feedback.textContent = [warning,'Check the text before saving. Images and layout are omitted.'].filter(Boolean).join(' ')
    } catch {
      feedback.textContent='Could not read this file. Try an unlocked copy or paste the text.'
    } finally {
      busy = false
      for (const el of form.elements) el.disabled = false
    }
  }
  $('#browse').onclick = () => pick.click()
  pick.onchange = () => {if (pick.files.length) loadFiles(pick.files);pick.value=''}
  drop.ondragover = e => {e.preventDefault();drop.style.borderColor='#165fdf'}
  drop.ondragleave = () => {drop.style.borderColor=''}
  drop.ondrop = e => {e.preventDefault();drop.ondragleave();loadFiles(e.dataTransfer.files)}
  $('#full').onclick = () => edit(undefined,{title:title.value,body:body.value,source:'Local'})
  form.onsubmit = e => {
    e.preventDefault()
    if (busy || !body.value.trim()) {feedback.textContent='Enter document text first.';return}
    if (!title.value.trim()) suggest()
    const v = {title:title.value.trim()||'Untitled draft',body:body.value.trim(),source:'Local',
      access:'Pilot',owner:'Unassigned',section:'Full text',date:today(),status:'Draft',n:1,refs:[]}
    if (data.docs.some(d=>latest(d).title.toLowerCase()===v.title.toLowerCase()) &&
        !confirm('This title already exists. Save as a separate document?')) return
    const d = {id:'SOP-'+String(data.docs.length+1).padStart(3,'0'),versions:[v]}
    data.docs.unshift(d)
    try {localStorage.setItem(key,JSON.stringify(data))}
    catch {data.docs.shift();feedback.textContent='Unable to save in this browser. Copy your text or try a shorter section.';return}
    change('Documents')
    view(d.id,1)
  }
}
