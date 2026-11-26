// Catch entry-module and dependency loading failures before they leave a permanent spinner.
const entry=document.querySelector('script[data-viewer-module]');
try{await import(entry.dataset.viewerModule);}catch(error){
 console.error('Viewer module failed to load:',error);
 document.getElementById('loading').hidden=true;
 document.getElementById('viewer-error').hidden=false;
}
