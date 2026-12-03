import {stagePDF} from '../rebuild/pdf-handoff.js';
if (new URLSearchParams(location.search).has('sample') || new URLSearchParams(location.search).has('demo'))
  location.replace('./rebuild/?sample');
const input = document.querySelector('#openFile'), status = document.querySelector('#startStatus');
let busy = false;
async function open(file) {
  if (busy || !file) return;
  busy = true;
  status.textContent = 'Opening your PDF…';
  try {
    const id = await stagePDF(file);
    location.assign('./rebuild/?upload=' + encodeURIComponent(id));
  } catch (error) {
    status.textContent = error.message + ' ';
    const link = document.createElement('a');
    link.href = './rebuild/?upload'; link.textContent = 'Choose a PDF in the editor';
    status.append(link); busy = false;
  }
}
document.querySelector('#choosePdf').onclick = () => input.click();
input.onchange = () => { open(input.files[0]); input.value = ''; };
for (const name of ['dragover', 'drop']) document.addEventListener(name, e => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  document.body.classList.toggle('dragging', name === 'dragover');
  if (name === 'drop') open(e.dataTransfer.files[0]);
});
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
