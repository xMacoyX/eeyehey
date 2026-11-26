import {bindControlPanel} from './control-panel.js';
// Reparent existing controls so every handler and equipment-specific state survives.
export function initFloatingControls(){
 const $=id=>document.getElementById(id),viewer=$('viewer');
 const panel=document.createElement('section');panel.id='floating-controls';panel.className='floating-controls';panel.setAttribute('aria-label','Viewer controls');
 panel.innerHTML='<header class="controls-header"><button class="controls-handle" aria-label="Move controls panel. Use arrow keys to move." title="Drag to move · arrow keys when focused"><span aria-hidden="true">⠿</span> Inspector</button><button class="controls-home" aria-label="Reset controls position" title="Reset panel position">↺</button><button class="controls-collapse" aria-expanded="true" aria-controls="controls-body" aria-label="Collapse controls">−</button></header><div id="controls-body" class="controls-body"></div>';
 viewer.append(panel);const body=$('controls-body'),handle=panel.querySelector('.controls-handle'),collapse=panel.querySelector('.controls-collapse');
 body.append(document.querySelector('.part-detail'));
 const row=document.createElement('div');row.className='controls-navigation';body.append(row);for(const id of ['sidebar-back','unit-selector','phase-selector'])row.append($(id));$('sidebar-back').style.display='none';
 const viewLabel=document.createElement('p');viewLabel.className='control-group-label';viewLabel.textContent='View';body.append(viewLabel,document.querySelector('.view-options'));
 const focus=document.createElement('div');focus.className='controls-focus';body.append(focus);for(const id of ['disconnect-focus','breaker-mechanism','inspect-subassembly','clear-selection'])focus.append($(id));
 body.append($('navigation-panel'));body.append($('disconnect-panel'));body.append(document.querySelector('.viewport-toolbar'));
 return bindControlPanel({panel,body,handle,collapse,home:panel.querySelector('.controls-home'),viewer});
}
