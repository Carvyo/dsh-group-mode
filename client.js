window.__ModuleLoader__.load({
  id: 'dsh-group-mode',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const PANEL = 'group-channel'
    const CHANNEL_DIRECTORY = '.dsh-group/channels'
    const CHANNEL_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    const css = `
      .gc-wrap,.gc-modal-backdrop,.gc-new-menu,.gc-reminder-compact{
        --gc-ink:var(--dsw-alias-label-primary);
        --gc-muted:var(--dsw-alias-label-secondary);
        --gc-accent:light-dark(#395dce,#99b0ff);
        --gc-accent-text:light-dark(#2c4aa5,#becdff);
        --gc-solid:light-dark(#3858c8,#4563ce);
        --gc-surface:var(--dsw-alias-bg-layer-1);
        --gc-panel:color-mix(in srgb,var(--gc-ink) 4%,var(--gc-surface));
        --gc-canvas:color-mix(in srgb,light-dark(#d9e2f1,#101621) 34%,var(--gc-surface));
        --gc-border:color-mix(in srgb,var(--gc-ink) 15%,var(--gc-surface));
        --gc-divider:color-mix(in srgb,var(--gc-ink) 9%,var(--gc-surface));
        --gc-rail:color-mix(in srgb,light-dark(#d1daed,#171e2b) 36%,var(--gc-panel));
        --gc-user:color-mix(in srgb,var(--gc-accent) 10%,var(--gc-surface));
        --gc-user-border:color-mix(in srgb,var(--gc-accent) 16%,var(--gc-surface));
        --gc-ok:light-dark(#146b57,#8edbc5);
        --gc-warn:light-dark(#905215,#f3bf7d);
        --gc-ok-fill:color-mix(in srgb,var(--gc-ok) 11%,var(--gc-surface));
        --gc-warn-fill:color-mix(in srgb,var(--gc-warn) 10%,var(--gc-surface));
        --gc-tint:color-mix(in srgb,var(--gc-accent) 9%,var(--gc-surface));
        --gc-shadow:light-dark(#22334d26,#0008);
        --gc-soft-shadow:light-dark(#22334d10,#0004);
      }
      .gc-wrap{
        height:100%;width:100%;min-height:0;display:flex;container:gc-shell / inline-size;
        background:var(--gc-surface);color:var(--gc-ink);font-size:13px;line-height:1.45;
      }
      .gc-shell-narrow{display:flex;flex:1;min-width:0;min-height:0}
      .gc-main{min-width:0;min-height:0;flex:1;display:flex;flex-direction:column}
      .gc-sidebar{
        box-sizing:border-box;flex:0 0 clamp(158px,22%,210px);min-width:0;padding:14px 11px;overflow:auto;
        background:var(--gc-rail);border-inline-end:1px solid var(--gc-divider);
      }
      .gc-sidebar[hidden]{display:none}
      .gc-sidebar-top,.gc-sidebar-label,.gc-header,.gc-header-actions,.gc-identity,.gc-footer-bar{
        display:flex;align-items:center;gap:10px;min-width:0;
      }
      .gc-sidebar-top,.gc-sidebar-label,.gc-header,.gc-footer-bar{justify-content:space-between}
      .gc-sidebar-top{padding:1px 3px 12px}
      .gc-sidebar-top .gc-title{margin:0;font-size:13px;white-space:nowrap}
      .gc-sidebar-top .gc-button{white-space:nowrap;color:var(--gc-accent-text);background:var(--gc-surface);border-color:var(--gc-user-border)}
      .gc-sidebar-label{padding:15px 5px 8px;margin:13px 0 0;border-top:1px solid var(--gc-divider)}
      .gc-sidebar-label .gc-small{font-variant-numeric:tabular-nums;color:var(--gc-muted)}
      .gc-nav-list,.gc-roster{display:grid;min-width:0;gap:3px}
      .gc-nav-row{display:flex;min-width:0;align-items:center;gap:2px}
      .gc-nav-group,.gc-nav-items{display:grid;min-width:0;grid-template-columns:minmax(0,1fr);gap:3px}
      .gc-nav-group+.gc-nav-group{margin-block-start:6px}
      .gc-nav-list .gc-nav-heading{box-sizing:border-box;display:flex;gap:5px;align-items:center;margin:0;padding:4px 5px;min-width:0;min-height:26px;font-size:12px;font-weight:600;color:var(--gc-muted)}
      .gc-nav-heading[data-current],.gc-nav-heading.gc-pinned{color:var(--gc-accent-text)}
      .gc-nav-heading .gc-nav-title{flex:1;min-width:0;text-align:start}
      .gc-nav-count{font-variant-numeric:tabular-nums;font-size:11px;flex:none}
      .gc-nav-count[data-unread]{color:white;background:var(--gc-solid);border-radius:10px;padding:1px 5px}
      .gc-nav-count[data-waiting]{color:var(--gc-warn);font-weight:700}
      .gc-nav-row[data-drop]{border-radius:8px;box-shadow:inset 0 -2px var(--gc-accent)}
      .gc-nav-row[data-drop=before]{box-shadow:inset 0 2px var(--gc-accent)}
      .gc-nav-row .gc-nav-meta{display:flex;align-items:center;min-width:0;gap:4px}
      .gc-nav-meta .gc-small{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .gc-nav-meta .gc-nav-await{flex:none}
      .gc-nav-entry[draggable=true]:active{cursor:grabbing}
      .gc-nav-row .gc-nav-entry{flex:1;min-width:0;padding-inline:5px;gap:5px}
      .gc-channel-more{flex:none;display:flex;align-items:center;justify-content:center;width:26px;min-height:26px;color:var(--gc-muted)}
      .gc-wrap .gc-rename-dialog{width:min(400px,calc(100vw - 32px));padding:18px;overflow-wrap:anywhere;box-sizing:border-box;border:1px solid var(--gc-border);border-radius:14px;color:var(--gc-ink);background:var(--gc-surface);box-shadow:0 15px 50px var(--gc-shadow)}
      .gc-rename-dialog::backdrop{background:color-mix(in srgb,var(--gc-ink) 28%,transparent)}
      .gc-rename-dialog .gc-title{margin:0 0 5px;font-size:16px}
      .gc-rename-dialog .gc-stack{margin-top:14px}
      .gc-nav-entry,.gc-roster-entry{
        position:relative;display:flex;align-items:center;gap:8px;min-width:0;min-height:35px;
        border:1px solid transparent;font-weight:550;
      }
      .gc-nav-list .gc-nav-entry.gc-active{
        border-color:var(--gc-user-border);background:var(--gc-tint);font-weight:700;
        box-shadow:inset 2px 0 var(--gc-accent);
      }
      .gc-nav-entry.gc-active .gc-channel-mark{background:var(--gc-solid);color:white}
      .gc-nav-entry .gc-channel-mark.gc-unread{width:auto;min-width:20px;padding-inline:3px;box-sizing:border-box;border-radius:12px;font-size:11px;font-variant-numeric:tabular-nums;background:var(--gc-solid);color:white}
      .gc-nav-text{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:2px;line-height:1.3}
      .gc-nav-await{font-size:11px;font-weight:650;color:var(--gc-warn);overflow-wrap:anywhere}
      .gc-nav-await::before{content:'!';display:inline-block;margin-inline-end:3px;font-weight:800}
      .gc-nav-entry .gc-badge{flex:none}
      .gc-roster-entry .gc-badge{background:var(--gc-surface)}
      .gc-roster-entry:hover:not(:disabled){background:var(--gc-surface)}
      .gc-nav-title,.gc-roster-name,.gc-channel-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-nav-entry .gc-badge,.gc-roster-entry .gc-badge{margin-inline-start:auto}
      .gc-roster-name{flex:1}
      .gc-roster-item{min-width:0}
      .gc-roster .gc-roster-entry[draggable=true]{cursor:grab;user-select:none}
      .gc-roster .gc-roster-entry[draggable=true]:active{cursor:grabbing}
      .gc-roster .gc-roster-entry[data-moving]{opacity:.55}
      .gc-roster .gc-roster-entry[data-drop=before]{box-shadow:inset 0 2px var(--gc-accent);background:var(--gc-tint)}
      .gc-roster .gc-roster-entry[data-drop=after]{box-shadow:inset 0 -2px var(--gc-accent);background:var(--gc-tint)}
      .gc-roster-edit{padding-bottom:9px;margin-bottom:10px;border-bottom:1px solid var(--gc-divider);overflow-wrap:anywhere}
      .gc-roster-edit summary{color:var(--gc-accent-text);font-weight:600;cursor:pointer}
      .gc-roster-edit .gc-small{display:block;line-height:1.55;margin:6px 0}
      .gc-roster-edit .gc-row{gap:6px;margin:8px 0;flex-wrap:wrap}
      .gc-roster-edit .gc-button{font-size:12px;padding:4px 7px}
      .gc-roster-edit .gc-row>.gc-input{flex:1;min-width:70px}
      .gc-roster-edit .gc-avatar{width:36px;height:36px;font-size:18px}
      .gc-roster-edit .gc-swatches{display:flex;gap:4px;flex-wrap:wrap}
      .gc-roster-edit .gc-swatch{min-height:28px;width:28px;display:grid;place-items:center;padding:0;border-radius:50%;background:transparent;color:var(--gc-muted)}
      .gc-roster-edit .gc-swatch[aria-pressed=true]{border-color:var(--gc-accent);box-shadow:0 0 0 1px var(--gc-accent)}
      .gc-swatch span{width:18px;height:18px;border-radius:50%;background:oklch(0.65 0.14 var(--gc-chip-hue))}
      .gc-avatar-disc img{position:absolute;inset:2px;border-radius:inherit;width:calc(100% - 4px);height:calc(100% - 4px);object-fit:cover;pointer-events:none}
      .gc-sidebar .gc-add-member{
        width:100%;margin-top:9px;text-align:start;white-space:nowrap;
        color:var(--gc-accent-text);background:transparent;border:1px dashed var(--gc-user-border);
      }
      .gc-roster-chevron{width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-2px) rotate(45deg);margin-inline:1px 3px;color:var(--gc-muted);flex:none}
      .gc-roster-entry[aria-expanded="true"],.gc-roster-entry[aria-expanded="true"]:hover{
        color:var(--gc-accent-text);background:var(--gc-tint);border-color:var(--gc-user-border);
      }
      .gc-roster-entry[aria-expanded="true"] .gc-roster-chevron{color:inherit;transform:translateY(2px) rotate(225deg)}
      .gc-member-menu,.gc-activity-panel{
        position:fixed;inset:auto;box-sizing:border-box;margin:0;padding:0;
        overflow:hidden;border:1px solid var(--gc-border);border-radius:12px;
        background:var(--gc-surface);color:var(--gc-ink);font:inherit;box-shadow:0 12px 36px var(--gc-shadow);
      }
      .gc-member-menu:popover-open,.gc-activity-panel:popover-open{display:flex;flex-direction:column}
      .gc-member-menu-heading,.gc-member-menu-actions{display:flex;align-items:center;gap:8px;flex:none;background:var(--gc-panel)}
      .gc-member-menu-heading{padding:9px 10px 9px 12px;border-bottom:1px solid var(--gc-divider)}
      .gc-member-menu-heading strong{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .gc-member-menu .gc-member-menu-close{flex:none;margin-inline-start:auto;width:28px;padding:0;font-size:18px;line-height:1;border-color:transparent;background:transparent}
      .gc-member-menu .gc-member-menu-close:hover{background:var(--gc-tint);color:var(--gc-accent-text)}
      .gc-member-menu-body{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:10px 12px}
      .gc-private{padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--gc-divider);overflow-wrap:anywhere}
      .gc-private summary{cursor:pointer;color:var(--gc-accent-text);font-weight:600}
      .gc-private textarea{margin:8px 0;resize:vertical;min-height:66px;box-sizing:border-box}
      .gc-private .gc-small{display:block;line-height:1.5;margin-top:5px}
      .gc-load{display:grid;gap:3px;padding:5px 9px 9px;font-variant-numeric:tabular-nums;border-bottom:1px solid var(--gc-divider)}
      .gc-load:last-child{border-bottom:none}
      .gc-watch{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:6px 0;color:var(--gc-warn);overflow-wrap:anywhere}
      .gc-member-menu-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;font-size:12px;color:var(--gc-muted)}
      .gc-member-menu-options>label:first-child{grid-column:1 / -1}
      .gc-member-menu .gc-input,.gc-member-menu .gc-select{max-width:100%;width:100%;min-width:0}
      .gc-member-menu .gc-select{text-overflow:ellipsis}
      .gc-member-menu .gc-member-intro{border-top:1px solid var(--gc-divider);padding-top:10px;margin-top:10px}
      .gc-member-menu-actions{flex-wrap:wrap;padding:8px 12px;border-top:1px solid var(--gc-divider)}
      .gc-member-menu-actions .gc-button{padding-inline:7px}
      .gc-member-menu-actions .gc-member-open{color:var(--gc-accent-text);background:var(--gc-tint);border-color:var(--gc-user-border)}
      .gc-member-admin .gc-member-intro{border-top:1px solid var(--gc-divider);padding-top:8px;margin-top:4px}
      .gc-member-intro textarea{resize:vertical}
      .gc-member-intro-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px}
      .gc-member-menu .gc-member-remove{color:var(--gc-warn);margin-inline-start:auto}
      .gc-member-menu .gc-member-remove:disabled{color:var(--gc-muted)}
      .gc-avatar,.gc-channel-mark{
        display:inline-grid;place-items:center;flex:none;
        background:var(--gc-tint);color:var(--gc-accent-text);font-weight:700;
      }
      .gc-avatar{
        width:26px;height:26px;border-radius:8px;font-size:12px;
        --gc-avatar-hue:260deg;
        --gc-avatar-ink:light-dark(oklch(0.41 0.13 var(--gc-avatar-hue)),oklch(0.84 0.13 var(--gc-avatar-hue)));
        --gc-ring-rx:8.6;   /* viewBox 单位:圆角方进度环的圆角,随各尺寸上下文换算 */
        color:var(--gc-avatar-ink);background:color-mix(in srgb,var(--gc-avatar-ink) 22%,var(--gc-surface));
      }
      /* rc.5:圆角方头像铺满头像槽;进度沿同一圆角方四边与圆角前进;外框尺寸不变(点击热区不变) */
      .gc-avatar{position:relative;background:transparent}
      .gc-avatar-disc{
        width:100%;height:100%;border-radius:inherit;display:inline-grid;place-items:center;
        color:var(--gc-avatar-ink);background:color-mix(in srgb,var(--gc-avatar-ink) 22%,var(--gc-surface));
      }
      .gc-avatar-ring{
        position:absolute;inset:0;width:100%;height:100%;
        pointer-events:none;overflow:visible;
      }
      .gc-avatar-ring rect{fill:none;rx:var(--gc-ring-rx,9)}
      .gc-avatar-ring .gc-ring-track{stroke:color-mix(in srgb,var(--gc-avatar-ink) 30%,transparent);stroke-width:1.6}
      .gc-avatar-ring .gc-ring-arc{stroke:var(--gc-accent);stroke-width:2.2;stroke-linecap:round}
      .gc-avatar-ring .gc-ring-arc.gc-ring-full{stroke:var(--gc-warn)}
      .gc-avatar-ring .gc-ring-unknown{
        stroke:color-mix(in srgb,var(--gc-muted) 60%,transparent);stroke-width:1.4;stroke-dasharray:2.5 3;
      }
      /* 用量提示:悬停与键盘聚焦都可见 */
      .gc-usage-host{position:relative}
      .gc-usage-host[data-gc-usage]:hover::after,
      .gc-usage-host[data-gc-usage]:focus-visible::after{
        content:attr(data-gc-usage);position:absolute;left:50%;bottom:calc(100% + 7px);transform:translateX(-50%);
        padding:4px 9px;border-radius:7px;border:1px solid var(--gc-divider);background:var(--gc-surface);
        color:var(--gc-accent-text);font-size:11px;font-weight:400;white-space:nowrap;z-index:60;pointer-events:none;
        box-shadow:0 3px 10px var(--gc-soft-shadow);
      }
      .gc-channel-mark{width:38px;height:38px;border-radius:11px;font-size:22px}
      .gc-nav-entry .gc-channel-mark{width:20px;height:20px;border-radius:6px;font-size:14px}
      .gc-header{
        padding:7px clamp(12px,2.5cqi,28px);border-bottom:1px solid var(--gc-divider);flex:0 0 auto;gap:8px;
        background:var(--gc-surface);
      }
      .gc-identity{flex:0 1 auto;min-width:0;gap:11px}
      .gc-identity .gc-navigation-toggle{
        flex:none;display:grid;place-items:center;width:31px;min-height:30px;padding:0;background:transparent;
      }
      .gc-navigation-icon{
        box-sizing:border-box;width:15px;height:13px;border:1px solid currentColor;border-radius:3px;
      }
      .gc-navigation-icon::before{
        content:"";display:block;box-sizing:border-box;width:5px;height:100%;
        border-inline-end:1px solid currentColor;
      }
      .gc-navigation-toggle[aria-expanded="true"] .gc-navigation-icon::before{background:var(--gc-user-border)}
      .gc-header .gc-channel-mark{
        background:linear-gradient(145deg,light-dark(#486be0,#5576e7),var(--gc-solid));color:white;
        box-shadow:0 2px 7px var(--gc-soft-shadow), inset 0 1px #ffffff30;
      }
      .gc-header-main{min-width:0}
      .gc-header-main .gc-title{margin:0 0 3px;font-size:clamp(17px,2.2cqi,23px);line-height:1.2;letter-spacing:-.025em}
      .gc-channel-description{
        font-size:12px;color:var(--gc-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
      }
      .gc-header-actions{flex-wrap:wrap;justify-content:flex-end;gap:7px;color:var(--gc-muted)}
      .gc-channel-routing,.gc-channel-tools{display:flex;align-items:center;flex-wrap:wrap;gap:5px;min-width:0}
      .gc-channel-routing{border:1px solid var(--gc-divider);border-radius:10px;padding:2px 5px;background:var(--gc-canvas)}
      .gc-channel-tools .gc-button{min-height:31px;border-color:transparent;background:transparent;white-space:nowrap}
      .gc-channel-tools .gc-button:hover:not(:disabled){background:var(--gc-panel)}
      .gc-channel-tools .gc-button.gc-search-trigger{display:grid;place-items:center;flex:none;width:31px;padding:0}
      .gc-search-trigger svg{width:17px;height:17px}
      .gc-wrap .gc-search-dialog{box-sizing:border-box;width:min(640px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:16px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--gc-border);border-radius:15px;background:var(--gc-surface);color:var(--gc-ink);box-shadow:0 15px 50px var(--gc-shadow)}
      .gc-search-dialog::backdrop{background:color-mix(in srgb,var(--gc-ink) 28%,transparent)}
      .gc-search-dialog .gc-row{margin:0 0 10px}
      .gc-search-dialog .gc-title{margin:0;flex:1;min-width:0;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gc-search-dialog .gc-row>.gc-button{flex:none}
      .gc-search-filters{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr) auto;align-items:center;gap:7px;margin-block:8px}
      .gc-search-filters .gc-select{max-width:100%;text-overflow:ellipsis}
      .gc-search-results{height:min(48dvh,420px);overflow:auto;overscroll-behavior:contain;margin-top:6px;scrollbar-gutter:stable;padding:3px}
      .gc-search-results .gc-link{display:grid;gap:4px;padding:9px;border-bottom:1px solid var(--gc-divider);overflow-wrap:anywhere;white-space:normal;grid-template-columns:minmax(0,1fr)}
      .gc-search-results .gc-link>span:first-child{display:flex;align-items:center;gap:6px;min-width:0}
      .gc-search-results bdi{flex:1;min-width:0;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gc-search-results mark{background:var(--gc-user-border);color:var(--gc-accent-text);border-radius:3px}
      .gc-search-results>.gc-button{width:100%;margin-top:8px}
      @media(max-width:420px){.gc-wrap .gc-search-dialog{padding:12px}.gc-search-filters{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.gc-search-filters>.gc-button{grid-column:1/-1}}
      .gc-channel-tools .gc-sidebar-toggle{border-color:var(--gc-user-border);color:var(--gc-accent-text);background:var(--gc-tint)}
      .gc-sidebar-toggle::before{
        content:"";display:inline-block;width:13px;height:11px;margin-inline-end:6px;vertical-align:-1px;
        border:1px solid currentColor;border-radius:3px;
        background:linear-gradient(to left,transparent 4px,currentColor 4px,currentColor 5px,transparent 5px);
      }
      .gc-header-field{display:flex;align-items:center;gap:5px;font-size:11px;white-space:nowrap}
      .gc-header-field .gc-select{
        width:auto;min-width:68px;max-width:136px;min-height:28px;padding:3px 7px;
        color:var(--gc-ink);font-weight:620;cursor:pointer;text-overflow:ellipsis;
      }
      .gc-header-field .gc-select:hover:not(:disabled){border-color:var(--gc-user-border);background:var(--gc-tint)}
      @supports (appearance:base-select) and selector(select::picker(select)){
        :is(.gc-header-field .gc-select,.gc-workspace-choice),:is(.gc-header-field .gc-select,.gc-workspace-choice)::picker(select){appearance:base-select}
        :is(.gc-header-field .gc-select,.gc-workspace-choice):open{border-color:var(--gc-accent);background:var(--gc-tint)}
        :is(.gc-header-field .gc-select,.gc-workspace-choice):open::picker-icon{rotate:180deg}
        :is(.gc-header-field .gc-select,.gc-workspace-choice)::picker(select){
          box-sizing:border-box;min-inline-size:148px;max-inline-size:min(300px,calc(100vw - 16px));
          max-block-size:min(280px,50dvh);margin-block:4px;padding:4px;overflow:auto;overscroll-behavior:contain;
          border:1px solid var(--gc-border);border-radius:8px;background:var(--gc-surface);color:var(--gc-ink);
          font:inherit;box-shadow:0 8px 24px var(--gc-shadow);
        }
        .gc-workspace-choice::picker(select){min-inline-size:min(300px,calc(100vw - 32px))}
        .gc-workspace-choice option[value="__add-workspace__"]{color:var(--gc-accent-text);font-weight:650}
        :is(.gc-header-field .gc-select,.gc-workspace-choice) option{
          min-height:28px;padding:5px 7px;border-radius:5px;white-space:normal;overflow-wrap:anywhere;
        }
        :is(.gc-header-field .gc-select,.gc-workspace-choice) option:hover{background:var(--gc-panel)}
        :is(.gc-header-field .gc-select,.gc-workspace-choice) option:checked{color:var(--gc-accent-text);background:var(--gc-tint)}
        :is(.gc-header-field .gc-select,.gc-workspace-choice) option:focus-visible{outline:2px solid var(--gc-accent);outline-offset:-2px}
      }
      .gc-title{font-size:18px;line-height:1.25;font-weight:700;margin:0 0 12px;overflow-wrap:anywhere}
      .gc-subtitle{font-size:13px;font-weight:650;color:var(--gc-muted);margin:14px 0 6px}
      .gc-row{display:flex;align-items:center;gap:8px;margin:6px 0;min-width:0}
      .gc-stack{display:flex;flex-direction:column;gap:6px;min-width:0}
      .gc-button,.gc-link{
        box-sizing:border-box;min-height:28px;font:inherit;color:inherit;cursor:pointer;
        transition:background-color .15s,border-color .15s;
      }
      .gc-button{
        border:1px solid var(--gc-border);border-radius:8px;background:var(--gc-surface);
        padding:5px 10px;font-weight:550;overflow-wrap:anywhere;
      }
      .gc-button:hover:not(:disabled),.gc-link:hover:not(:disabled){background:var(--gc-panel)}
      .gc-button:disabled,.gc-select:disabled,.gc-input:disabled{cursor:default;opacity:.6}
      .gc-link{border:0;background:transparent;text-align:start;border-radius:8px;padding:5px 8px;width:100%}
      .gc-wrap .gc-active,.gc-modal .gc-active{
        color:var(--gc-accent-text);background:var(--gc-tint);border-color:transparent;
      }
      .gc-wrap .gc-primary,.gc-modal .gc-primary{
        color:#fff;background:var(--gc-solid);border-color:transparent;
      }
      .gc-wrap .gc-primary:hover:not(:disabled),.gc-modal .gc-primary:hover:not(:disabled){
        background:color-mix(in srgb,var(--gc-solid) 88%,#000);
      }
      .gc-small{font-size:11px;color:var(--gc-muted)}
      .gc-input,.gc-select{
        box-sizing:border-box;min-width:0;min-height:32px;width:100%;font:inherit;padding:7px 9px;
        border:1px solid var(--gc-border);border-radius:8px;background:var(--gc-surface);color:inherit;
      }
      .gc-input::placeholder{color:light-dark(#586579,#abb5c7);opacity:1}
      .gc-select option,.gc-select optgroup{background-color:var(--gc-surface);color:var(--gc-ink)}
      .gc-select option:disabled{color:var(--gc-muted)}
      .gc-button:focus-visible,.gc-link:focus-visible,.gc-input:focus-visible,.gc-select:focus-visible,.gc-message:focus-visible,.gc-message-file:focus-visible{
        outline:2px solid var(--gc-accent);outline-offset:1px;
      }
      .gc-main[data-gc-reading]{
        position:relative;container:gc-reading / inline-size;background:var(--gc-canvas);
      }
      .gc-file-drop{position:absolute;inset:8px;z-index:12;pointer-events:none;display:grid;place-content:center;justify-items:center;padding:16px;box-sizing:border-box;overflow:hidden;text-align:center;gap:8px;color:var(--gc-ink);background:color-mix(in srgb,var(--gc-surface) 93%,transparent);border:2px dashed var(--gc-accent);border-radius:14px;overflow-wrap:anywhere}
      .gc-file-drop strong{max-width:100%;font-size:16px;color:var(--gc-accent-text);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
      .gc-file-drop span{font-size:12px;line-height:1.6}
      .gc-message-area{position:relative;display:flex;flex:1;min-height:64px;min-width:0}
      .gc-message-area .gc-latest{position:absolute;inset-inline-end:18px;bottom:10px;z-index:2;max-width:calc(100% - 28px);border-radius:18px;box-shadow:0 2px 10px var(--gc-shadow);color:var(--gc-accent-text);font-size:12px}
      .gc-message-area .gc-latest[data-unread]{background:var(--gc-solid);color:white;border-color:transparent}
      .gc-message-area .gc-latest[data-unread]:hover{background:var(--gc-solid);filter:brightness(1.1)}
      .gc-reading-column{box-sizing:border-box;width:var(--gc-track-width);max-width:100%;margin-inline:auto;min-height:100%}
      .gc-reading-column:has(>.gc-empty){height:100%}
      .gc-width-handle{
        position:absolute;inset-block:0;width:14px;z-index:1;cursor:col-resize;touch-action:none;user-select:none;
      }
      .gc-width-handle[data-side="left"]{left:calc((100% - var(--gc-track-width)) / 2 - 18px)}
      .gc-width-handle[data-side="right"]{right:calc((100% - var(--gc-track-width)) / 2 - 18px)}
      .gc-width-handle::after{
        content:"";position:absolute;inset-inline:6px;top:50%;height:30px;transform:translateY(-50%);
        border-radius:2px;background:var(--gc-muted);opacity:.35;pointer-events:none;
      }
      .gc-width-handle:hover::after,.gc-width-handle:focus-visible::after,.gc-width-handle[data-dragging]::after{
        opacity:1;background:var(--gc-accent);
      }
      .gc-width-handle:focus-visible{outline:1px solid var(--gc-accent);outline-offset:-2px}
      .gc-messages{
        box-sizing:border-box;overflow:auto;flex:1;min-width:0;min-height:0;overscroll-behavior:contain;
        background:var(--gc-canvas);
        padding:20px 0 8px;scrollbar-gutter:stable both-edges;
      }
      .gc-message{
        position:relative;box-sizing:border-box;min-width:min(172px,calc(100% - 36px));width:fit-content;max-width:min(91%,calc(100% - 36px));margin:0 0 18px;margin-inline-start:36px;
        padding:11px 14px;border:1px solid var(--gc-divider);border-radius:6px 15px 15px 15px;
        background:var(--gc-surface);overflow-wrap:anywhere;box-shadow:0 2px 5px var(--gc-soft-shadow);
      }
      .gc-message[data-kind="result"]{border-inline-start:3px solid color-mix(in srgb,var(--gc-ok) 55%,var(--gc-surface))}
      .gc-message[data-kind="assignment"]{background:var(--gc-tint);border-inline-start:3px solid var(--gc-accent)}
      .gc-message[data-kind="assignment"] .gc-message-meta>.gc-badge,.gc-message .gc-dispatch-target{
        color:var(--gc-accent-text);background:var(--gc-tint);max-width:100%;overflow-wrap:anywhere;
      }
      .gc-dispatch-target{display:inline-block;margin-top:6px;font-weight:650}
      .gc-dispatch-details>summary{cursor:pointer;color:var(--gc-ink);font-weight:600;overflow-wrap:anywhere}
      .gc-dispatch-details[open]>.gc-message-body{margin-top:6px;padding-inline-start:9px;border-inline-start:1px solid var(--gc-border)}
      .gc-dispatch-details>summary:focus-visible{outline:2px solid var(--gc-accent);outline-offset:2px}
      .gc-message[data-kind="question"]:not([data-question-closed]){border-inline-start:3px solid var(--gc-warn);background:var(--gc-warn-fill)}
      .gc-mine{margin-inline:auto 0;max-width:88%;background:var(--gc-user);border-color:var(--gc-user-border);border-radius:15px 6px 15px 15px}
      .gc-message-meta{display:flex;align-items:center;gap:5px 8px;flex-wrap:wrap;margin-bottom:7px}
      .gc-message-meta>.gc-badge{margin-inline-start:0}
      .gc-message-avatar{
        position:absolute;inset-inline-start:-36px;inset-block-start:1px;width:27px;height:27px;border-radius:9px;--gc-ring-rx:9.3;
      }
      .gc-message-avatar>.gc-avatar,.gc-message-avatar-trigger>.gc-avatar{width:100%;height:100%;border-radius:inherit}
      .gc-message-avatar-trigger{
        position:relative;display:grid;place-items:center;width:100%;height:100%;padding:0;border:0;
        border-radius:inherit;background:transparent;cursor:pointer;
      }
      .gc-message-avatar-trigger:hover,.gc-message-avatar-trigger[aria-expanded="true"]{
        outline:1px solid var(--gc-accent);outline-offset:1px;
      }
      .gc-message-avatar-trigger:focus-visible{outline:2px solid var(--gc-accent);outline-offset:2px}
      .gc-message-avatar-trigger .gc-roster-chevron{
        position:absolute;inset-inline-end:-1px;inset-block-end:0;width:5px;height:5px;margin:0;color:var(--gc-accent-text);
      }
      .gc-message-avatar-trigger[aria-expanded="true"] .gc-roster-chevron{transform:translateY(1px) rotate(225deg)}
      .gc-author{font-weight:680;color:var(--gc-ink)}
      .gc-message-time{color:var(--gc-muted);font-size:11px;margin-inline-start:auto;font-variant-numeric:tabular-nums}
      .gc-message[data-kind="result"] .gc-message-meta>.gc-badge{background:var(--gc-ok-fill);color:var(--gc-ok)}
      .gc-message[data-kind="question"]:not([data-question-closed]) .gc-message-meta>.gc-badge{background:var(--gc-warn-fill);color:var(--gc-warn)}
      .gc-message[data-highlighted='true']{outline:2px solid var(--gc-accent);outline-offset:2px}
      .gc-message-links .gc-link:active{background:var(--gc-tint);transform:translateY(1px)}
      .gc-jump-feedback{min-height:25px;margin:0;padding:4px 13px;color:var(--gc-accent-text);background:var(--gc-tint);font-size:12px}
      .gc-reminders{flex:none;min-width:0;max-height:min(23dvh,160px);overflow:auto;overscroll-behavior:contain;padding:3px 10px;background:var(--gc-ok-fill);color:var(--gc-ok);font-size:12px}
      .gc-reminders[data-action]{background:var(--gc-warn-fill);color:var(--gc-warn)}
      .gc-reminder-compact{display:flex;align-items:center;min-width:0;max-width:min(28vw,196px);background:var(--gc-ok-fill);color:var(--gc-ok);border-radius:8px}
      .gc-reminder-compact[data-action]{background:var(--gc-warn-fill);color:var(--gc-warn)}
      .gc-reminder-compact .gc-link{width:auto;min-width:0;color:inherit;padding:3px 6px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:12px;min-height:26px}
      .gc-reminder-compact .gc-link:last-child{flex:none}
      .gc-reminder{display:flex;min-width:0;gap:5px;align-items:center}
      .gc-reminder .gc-link{flex:1;display:flex;align-items:center;min-width:0;gap:6px;min-height:28px;padding:3px 4px;color:inherit;font-size:inherit}
      .gc-reminder .gc-link b{flex:none}
      .gc-reminder .gc-link span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0}
      .gc-reminder .gc-button{flex:none;font-size:12px;min-height:26px;min-width:26px;padding:2px 5px;background:transparent;color:inherit;border-color:transparent}
      .gc-reminder .gc-button:hover:not(:disabled){background:var(--gc-surface)}
      .gc-reminder .gc-link::after{content:'›';margin-inline-start:auto;font-weight:700}
      .gc-vacancies{flex:none;max-height:17dvh;overflow:auto;padding:5px 12px;background:var(--gc-warn-fill);color:var(--gc-ink);font-size:12px;overflow-wrap:anywhere}
      .gc-vacancies>div{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:3px 0}
      .gc-vacancies>div>span{flex:1 1 150px;min-width:0}
      .gc-vacancies .gc-button{font-size:12px;min-height:26px;padding:3px 8px}
      /* rc.9:垂直对齐修复——移除 rc.6 遗留的 margin-top:19px,改 align-self:center,
         让控制簇与「需求处理」共用顶栏中线;横向不动(margin-inline-start:auto 仍贴 strip 右缘),
         成员卡靠左、按钮顺序、间距与事件均不变;窄窗换行规则不变 */
      .gc-activity-strip{display:flex;align-items:flex-start;justify-content:flex-start;gap:6px;flex:1 1 0;min-width:0;align-self:stretch;padding:2px 0}
      .gc-activity-controls{
        display:flex;align-items:center;gap:4px;flex:none;align-self:center;margin-inline-start:auto;
      }
      .gc-activity-toggle.gc-button{display:grid;place-items:center;flex:none;width:27px;min-height:30px;padding:0}
      .gc-activity-toggle .gc-roster-chevron{margin:0}
      .gc-activity-toggle[aria-expanded="true"] .gc-roster-chevron{transform:translateY(2px) rotate(225deg)}
      .gc-activity-feed{
        display:grid;grid-template-rows:repeat(2,auto);grid-auto-flow:column;grid-auto-columns:max-content;
        align-items:stretch;gap:4px 6px;flex:0 1 auto;min-width:0;
        overflow-x:auto;overscroll-behavior-inline:contain;padding:3px;scrollbar-width:thin;
      }
      /* 状态文本只收缩省略,头像/姓名/状态点不被挤掉;完整内容悬停读 title */
      .gc-activity-feed .gc-live-status{
        display:inline-block;max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;
      }
      .gc-activity-feed[hidden],.gc-activity-feed>.gc-roster-item[hidden]{display:none}
      .gc-activity-feed>.gc-roster-item{flex:none}
      .gc-activity-feed>.gc-small{white-space:nowrap}
      .gc-activity-feed .gc-activity-member.gc-button{
        width:auto;max-width:min(310px,calc(100cqi - 18px));min-height:25px;padding:2px 6px;gap:5px;
        background:var(--gc-tint);border-color:var(--gc-user-border);
      }
      .gc-activity-feed .gc-activity-member:hover{border-color:var(--gc-accent)}
      .gc-activity-feed .gc-avatar{width:18px;height:18px;border-radius:6px;font-size:10px;--gc-ring-rx:9.3}
      .gc-activity-feed .gc-activity-person{display:flex;align-items:center;gap:4px}
      .gc-activity-feed .gc-activity-person>strong{max-width:75px;flex:none}
      .gc-activity-feed .gc-roster-chevron{display:none}
      .gc-activity-trigger.gc-button{
        display:inline-flex;align-items:center;gap:5px;flex:none;min-height:30px;
        padding:3px 7px;white-space:nowrap;background:var(--gc-surface);
      }
      .gc-activity-trigger[data-active="true"],.gc-activity-trigger[aria-expanded="true"]{
        color:var(--gc-accent-text);background:var(--gc-tint);border-color:var(--gc-user-border);
      }
      .gc-activity-trigger .gc-badge{margin:0;padding:0 4px}
      .gc-activity-icon{
        display:inline-block;flex:none;width:15px;height:13px;
        background:
          linear-gradient(currentColor,currentColor) 1px 8px / 2px 4px,
          linear-gradient(currentColor,currentColor) 6px 2px / 2px 10px,
          linear-gradient(currentColor,currentColor) 11px 5px / 2px 7px;
        background-repeat:no-repeat;
      }
      .gc-activity-heading{
        display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none;
        padding:7px 9px 7px 13px;background:var(--gc-panel);border-bottom:1px solid var(--gc-divider);
      }
      .gc-activity-heading .gc-button{padding:0 6px}
      .gc-modal.gc-overview{width:min(856px,calc(100vw - 24px));scroll-padding-top:74px}
      .gc-overview::backdrop{background:color-mix(in srgb,var(--gc-ink) 28%,transparent)}
      .gc-overview .gc-title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gc-overview-note{color:var(--gc-muted);font-size:12px;margin:6px 0}
      .gc-overview-person{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 18px;padding:12px 0;border-top:1px solid var(--gc-divider)}
      .gc-overview-person>header{display:flex;align-items:center;gap:6px;flex-wrap:wrap;grid-column:1/-1}
      .gc-overview-person>header>bdi{font-weight:660;min-width:0}
      .gc-overview-person>header>.gc-button{margin-inline-start:auto;padding:3px 8px;font-size:12px}
      .gc-overview-person .gc-badge{white-space:normal;margin:0;font-size:11px}
      .gc-overview-person [data-tone=active]{color:var(--gc-accent-text);background:var(--gc-tint)}
      .gc-overview-person [data-tone=alert]{color:var(--gc-warn);background:var(--gc-warn-fill)}
      .gc-overview-person dl{display:grid;grid-template-columns:max-content minmax(0,1fr);align-content:start;gap:4px 9px;font-size:12px;min-width:0;margin:0}
      .gc-overview-person dt{color:var(--gc-muted)}
      .gc-overview-person dd{margin:0;min-width:0}
      .gc-overview-load{min-width:0;font-size:12px;font-variant-numeric:tabular-nums}
      .gc-overview-tasks{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;margin-bottom:4px}
      .gc-overview-tasks span{border-radius:4px;padding:1px 3px;color:var(--gc-muted)}
      @media(max-width:680px){.gc-overview-person{grid-template-columns:minmax(0,1fr)}}
      .gc-activity-list{min-height:0;overflow:auto;overscroll-behavior:contain;padding:6px;scrollbar-width:thin}
      .gc-activity-list>.gc-small{margin:2px 6px 6px}
      .gc-activity-member.gc-button{
        display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:38px;
        padding:5px 6px;text-align:start;background:transparent;border-color:transparent;
      }
      .gc-activity-member:hover:not(:disabled),.gc-activity-member[aria-expanded="true"]{
        background:var(--gc-tint);border-color:var(--gc-user-border);
      }
      .gc-activity-person{display:grid;flex:1;min-width:0}
      .gc-activity-person>*{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-activity-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--gc-accent)}
      @container gc-reading (max-width:1130px){
        .gc-header .gc-identity{width:100%;flex-wrap:wrap;row-gap:3px}
        .gc-header .gc-header-main{flex:1}

      }
      @container gc-reading (max-width:980px){
        .gc-activity-trigger .gc-activity-label{display:none}
        .gc-activity-trigger.gc-button{justify-content:center;min-width:30px;padding-inline:5px}
      }
      .gc-history-title{font-size:13px;line-height:1.35;font-weight:670;margin:0 0 5px;overflow-wrap:anywhere}
      .gc-history-assignments{margin-top:12px}
      .gc-history-assignments>summary{cursor:pointer;font-weight:650}
      .gc-message-body{white-space:pre-wrap;line-height:1.7;font-size:14px;min-width:0;user-select:text}
      .gc-message-body :is(h3,h4,h5,h6){margin:0;font-size:1.08em;font-weight:680;line-height:1.6}
      .gc-message-body h3{font-size:1.2em}
      .gc-message-body :is(ol,ul){margin:0;padding-inline-start:1.8em;list-style:revert}
      .gc-message-body blockquote{margin:0;padding-inline:10px;color:var(--gc-muted);border-inline-start:3px solid var(--gc-accent)}
      .gc-message-body code{font: .93em/1.55 ui-monospace,Consolas,monospace}
      .gc-message-body .gc-inline-code{background:var(--gc-panel);padding:1px 4px;border-radius:4px}
      .gc-code-block{max-width:100%;min-width:0;border-radius:8px;border:1px solid var(--gc-divider);background:var(--gc-canvas);overflow:hidden;margin:6px 0}
      .gc-code-bar{display:flex;gap:6px;align-items:center;justify-content:space-between;padding:2px 8px;color:var(--gc-muted);background:var(--gc-panel);user-select:none}
      .gc-code-bar .gc-link{width:auto;min-height:24px;color:var(--gc-accent-text);padding:2px 4px}
      .gc-code-block pre{margin:0;padding:9px;max-height:45dvh;overflow:auto;white-space:pre;overflow-wrap:normal;tab-size:4;direction:ltr;user-select:text}
      .gc-code-block pre:focus-visible{outline:2px solid var(--gc-accent);outline-offset:-2px}
      .gc-wrap .gc-copy-fallback{box-sizing:border-box;width:min(500px,calc(100vw - 24px));max-height:calc(100dvh - 24px);border:1px solid var(--gc-border);border-radius:12px;padding:14px;background:var(--gc-surface);color:var(--gc-ink)}
      .gc-copy-fallback::backdrop{background:color-mix(in srgb,var(--gc-ink) 30%,transparent)}
      .gc-copy-fallback textarea{display:block;margin:8px 0;min-height:130px;height:36dvh;resize:vertical;user-select:text}
      .gc-dispatch-details.gc-long-message>summary{font-weight:400;white-space:normal}
      .gc-long-message>summary>span{color:var(--gc-accent-text);font-size:12px;font-weight:600;margin-inline-end:6px;user-select:none}
      .gc-long-message[open]>summary>.gc-expand,.gc-long-message[open]>summary>.gc-excerpt,.gc-long-message:not([open])>summary>.gc-collapse{display:none}
      .gc-message-web-link{display:inline;padding:0;border:0;background:transparent;color:var(--gc-accent-text);font:inherit;text-decoration:underline;cursor:pointer;overflow-wrap:anywhere}
      .gc-modal.gc-quote-dialog{width:min(540px,calc(100vw - 24px))}
      .gc-quote-dialog::backdrop{background:color-mix(in srgb,var(--gc-ink) 28%,transparent)}
      .gc-quote-dialog textarea{resize:vertical;min-height:76px;max-height:32dvh}
      .gc-quote-dialog .gc-small{font-size:12px;line-height:1.55;overflow-wrap:anywhere}
      .gc-quote-preview,.gc-message .gc-quote-source{display:block;box-sizing:border-box;max-width:100%;padding:7px 10px;margin:6px 0 10px;text-align:start;border:0;border-inline-start:3px solid var(--gc-accent);border-radius:5px;background:var(--gc-panel);color:var(--gc-ink);font-size:12px;overflow-wrap:anywhere;line-height:1.5}
      .gc-quote-preview{max-height:18dvh;overflow:auto;white-space:pre-wrap}
      .gc-message .gc-quote-source{width:100%;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .gc-message .gc-quote-source:hover{background:var(--gc-tint)}
      .gc-message-links{
        display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;
        margin-top:9px;padding-top:5px;border-top:1px solid var(--gc-divider);
      }
      .gc-message-links .gc-link{width:auto;min-height:24px;color:var(--gc-accent-text);padding:2px 5px;border-radius:5px}
      .gc-empty{display:grid;place-content:center;justify-items:center;gap:7px;min-height:100%;text-align:center;color:var(--gc-muted)}
      .gc-main.gc-list-error{overflow:auto}
      .gc-list-error>.gc-empty{flex:none;min-height:0;margin-block:auto;grid-template-columns:minmax(0,1fr);padding:12px}
      .gc-list-error>.gc-error{flex:none;padding-inline:12px}
      .gc-recovery{min-height:0;flex:1;overflow:auto;padding:20px;display:flex;align-items:center;flex-direction:column;gap:12px;text-align:center;overflow-wrap:anywhere}
      .gc-recovery>*{max-width:min(100%,480px);margin:0}
      .gc-recovery>:first-child{margin-top:auto}
      .gc-recovery>:last-child{margin-bottom:auto}
      .gc-recovery-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
      .gc-recovery .gc-archive-missing{color:var(--gc-warn)}
      .gc-empty .gc-title{margin:3px 0 0;color:var(--gc-ink)}
      .gc-empty .gc-channel-mark{width:48px;height:48px;border:1px solid var(--gc-user-border);border-radius:14px;background:var(--gc-surface)}
      .gc-empty p{max-width:min(100%,25em);padding-inline:10px;margin:0;text-wrap:balance}
      .gc-empty .gc-button{margin-top:5px}
      .gc-reading-column:has(>.gc-start){display:grid;align-items:center;grid-template-columns:minmax(0,1fr)}
      .gc-start{box-sizing:border-box;width:min(100%,420px);margin:0 auto;padding:12px;min-width:0;overflow-wrap:anywhere}
      .gc-start .gc-title{font-size:16px;line-height:1.4;margin:0 0 4px}
      .gc-start-note{margin:0;font-size:12px;color:var(--gc-muted);line-height:1.55}
      .gc-start-list{display:grid;gap:6px;margin-top:13px;grid-template-columns:minmax(0,1fr)}
      .gc-start .gc-button{display:flex;text-align:start;gap:6px 12px;align-items:center;flex-wrap:wrap;padding:9px 12px;min-width:0}
      .gc-start .gc-button strong{color:var(--gc-accent-text);font-weight:600}
      .gc-start .gc-button span{font-size:12px;color:var(--gc-muted);font-weight:400;flex:1 1 12em;min-width:0}
      .gc-start .gc-button::after{content:'›';margin-inline-start:auto;color:var(--gc-muted)}
      .gc-modal [data-gc-guide]:focus{scroll-margin-block:84px 44px;outline:2px solid var(--gc-accent);outline-offset:2px}
      .gc-main>.gc-error{margin:6px 14px}
      .gc-main>.gc-workspace[hidden]{display:none}
      .gc-modes{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 12px;border-block-end:1px solid var(--gc-divider);background:var(--gc-surface)}
      .gc-mode-switch{display:flex;flex-wrap:wrap;gap:2px;padding:2px;border-radius:10px;background:var(--gc-panel)}
      .gc-mode-switch .gc-button{display:inline-flex;align-items:center;gap:5px;background:transparent;border-color:transparent;font-size:12px;min-height:28px;padding:4px 12px}
      .gc-mode-switch .gc-button[aria-pressed=true]{background:var(--gc-surface);border-color:var(--gc-user-border);color:var(--gc-accent-text);box-shadow:0 1px 3px var(--gc-soft-shadow);font-weight:650}
      .gc-mode-switch .gc-button[data-running]::after{content:'';flex:none;width:7px;height:7px;border-radius:50%;background:var(--gc-ok)}
      .gc-modes .gc-small{font-size:12px;overflow-wrap:anywhere}
      .gc-modes .gc-mode-active{color:var(--gc-ok)}
      .gc-lounge{min-width:0;min-height:0;flex:1;display:flex;flex-direction:column;--gc-track-width:min(940px,calc(100% - 32px));overflow:auto;overscroll-behavior:contain}
      .gc-lounge-controls,.gc-lounge-composer,.gc-lounge-line{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;min-width:0;overflow-wrap:anywhere}
      .gc-lounge-controls{flex:none;box-sizing:border-box;width:var(--gc-track-width);margin-inline:auto;padding:6px 0}
      .gc-lounge-state{flex:1 1 210px;min-width:0;line-height:1.6;font-size:12px;overflow-wrap:anywhere}
      .gc-lounge-state strong{margin-inline-end:8px;color:var(--gc-accent-text)}
      .gc-lounge .gc-message-area{min-height:112px}
      .gc-lounge .gc-message[data-summary]{border-inline-start:3px solid var(--gc-ok)}
      .gc-lounge .gc-small{font-size:12px;line-height:1.5;overflow-wrap:anywhere}
      .gc-lounge .gc-button{min-height:28px;font-size:12px;padding:4px 9px}
      .gc-lounge-round{display:flex;gap:8px;align-items:center;justify-content:center;color:var(--gc-muted);font-size:12px;margin:6px auto 14px}
      .gc-lounge-round::before,.gc-lounge-round::after{content:'';height:1px;flex:1;background:var(--gc-divider)}
      .gc-lounge-intro{max-width:540px;margin:clamp(8px,8dvh,78px) auto 8px;padding-inline:12px;line-height:1.7;overflow-wrap:anywhere}
      .gc-lounge-intro h3{margin:0 0 4px;font-size:17px}
      .gc-lounge-intro p,.gc-lounge-note p{margin:4px 0}
      .gc-lounge .gc-lounge-composer{width:var(--gc-track-width);margin:6px auto 10px;max-height:48dvh;overflow:auto;overscroll-behavior:contain;flex:none;flex-flow:column nowrap;align-items:stretch}
      .gc-lounge-composer>*{flex-shrink:0;min-width:0;max-width:100%}
      .gc-lounge-line>label{display:flex;align-items:center;gap:5px;min-width:0;font-size:12px;color:var(--gc-muted)}
      .gc-lounge-line .gc-select{min-width:60px;width:auto;max-width:180px;padding:4px 7px;overflow:hidden;text-overflow:ellipsis}
      .gc-lounge-line label:first-child{flex:1 1 146px}
      .gc-lounge-line label:first-child .gc-select{flex:1;max-width:260px}
      .gc-lounge-composer textarea{min-height:56px;max-height:22dvh;resize:vertical;font:inherit;line-height:1.5;box-sizing:border-box}
      .gc-lounge-note{font-size:12px;color:var(--gc-muted);line-height:1.55;overflow-wrap:anywhere}
      .gc-lounge-note summary{cursor:pointer;color:var(--gc-accent-text)}
      .gc-lounge-footer{justify-content:flex-end}
      .gc-lounge-footer>.gc-small:first-child{flex:1 1 168px}
      .gc-modal.gc-promote{width:min(520px,calc(100vw - 24px))}
      .gc-promote::backdrop{background:color-mix(in srgb,var(--gc-ink) 28%,transparent)}
      .gc-promote textarea{resize:vertical;min-height:104px;max-height:42dvh;line-height:1.55}
      @container gc-reading (max-width:560px){
        .gc-lounge{--gc-track-width:calc(100% - 18px)}
        .gc-modes{padding:4px 8px;gap:3px 6px}
        .gc-mode-switch .gc-button{padding-inline:8px}
        .gc-modes .gc-mode-caption{display:none}
        .gc-lounge-composer{padding:7px;margin-bottom:6px}
      }
      .gc-workspace{
        display:grid;flex:1;min-width:0;min-height:0;
        --gc-reading-span:100cqi;
        --gc-reading-edge:36px;
        --gc-reading-default:clamp(860px,72cqi,1280px);
        --gc-track-width:min(var(--gc-user-width,var(--gc-reading-default)),calc(var(--gc-reading-span) - 2 * var(--gc-reading-edge)));
        grid-template:"tasks" minmax(0,auto) "messages" minmax(48px,1fr) "composer" auto / minmax(0,1fr);
      }
      .gc-wrap[data-task-position="composer"] .gc-workspace{
        grid-template:"messages" minmax(48px,1fr) "tasks" minmax(0,auto) "composer" auto / minmax(0,1fr);
      }
      .gc-wrap[data-task-position="hidden"] .gc-workspace{
        grid-template:"messages" minmax(48px,1fr) "composer" auto / minmax(0,1fr);
      }
      .gc-wrap[data-task-position="full"] .gc-workspace{
        grid-template:"tasks" minmax(0,1fr) / minmax(0,1fr);
      }
      .gc-wrap[data-appearance="focus"] .gc-workspace{--gc-reading-default:clamp(640px,80cqi,920px)}
      .gc-workspace .gc-message-area{grid-area:messages;min-height:0}
      .gc-workspace .gc-task-area{grid-area:tasks;min-height:0}
      .gc-workspace .gc-footer{grid-area:composer}
      .gc-task-area,.gc-footer{
        box-sizing:border-box;min-width:0;flex:0 0 auto;
        width:var(--gc-track-width);margin-inline:auto;
      }
      .gc-footer{padding-bottom:12px}
      @container gc-reading (max-width:820px){
        .gc-workspace{--gc-reading-edge:12px;--gc-track-width:calc(var(--gc-reading-span) - 24px)}
        .gc-width-handle{display:none}
      }
      .gc-composer{
        box-sizing:border-box;min-width:0;display:flex;flex-direction:column;gap:5px;
        border:1px solid var(--gc-border);border-radius:16px;background:var(--gc-surface);padding:8px 10px;
        box-shadow:0 4px 16px var(--gc-soft-shadow);
      }
      .gc-composer:focus-within{border-color:var(--gc-accent);box-shadow:0 0 0 2px var(--gc-tint)}
      .gc-composer[data-broadcast]{border-color:var(--gc-warn)}
      .gc-broadcast-notice{
        display:flex;align-items:center;justify-content:space-between;gap:6px 10px;flex-wrap:wrap;
        padding:5px 8px;margin-bottom:5px;border-radius:6px;background:var(--gc-warn-fill);color:var(--gc-warn);
      }
      .gc-broadcast-notice .gc-button{color:inherit;border-color:currentColor}
      .gc-broadcast-notice-text{min-width:0;flex:1 1 145px}
      .gc-mention-editor{position:relative;min-width:0}
      .gc-composer textarea,.gc-mention-backdrop{
        box-sizing:border-box;width:100%;font:inherit;font-size:14px;line-height:1.45;
        padding:7px 8px;border:0;white-space:pre-wrap;overflow-wrap:break-word;
        scrollbar-width:thin;scrollbar-gutter:stable;
      }
      .gc-composer textarea{
        display:block;position:relative;resize:none;min-height:calc(2lh + 14px);
        max-height:max(calc(2lh + 14px),min(calc(12lh + 14px),34dvh));
        background:transparent;overflow-y:auto;
      }
      .gc-mention-backdrop{position:absolute;inset:0;overflow:hidden;color:transparent;pointer-events:none}
      .gc-mention-mark{background:var(--gc-tint);color:transparent;border-radius:3px}
      .gc-mention-picker{
        position:absolute;z-index:3;inset-inline-start:0;bottom:calc(100% + 6px);
        box-sizing:border-box;width:min(100%,248px);max-height:min(224px,36dvh);
        margin:0;padding:4px;overflow:auto;overscroll-behavior:contain;list-style:none;
        border:1px solid var(--gc-border);border-radius:10px;background:var(--gc-surface);
        box-shadow:0 8px 24px var(--gc-shadow);
      }
      .gc-mention-option{padding:6px 8px;border-radius:6px;overflow-wrap:anywhere;cursor:pointer}
      .gc-mention-option[aria-selected="true"],.gc-mention-option:hover{
        color:var(--gc-accent-text);background:var(--gc-tint);
      }
      .gc-composer textarea:not([data-height-locked]){field-sizing:content}
      .gc-composer textarea[data-height-locked]{height:calc(2lh + 14px)}

      .gc-composer textarea:focus-visible{outline:none}
      .gc-composer-hint{text-align:end;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-composer-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;min-width:0}
      .gc-composer-meta .gc-composer-hint{margin-inline-start:auto}
      .gc-composer-route{min-width:0;color:var(--gc-accent-text);font-weight:550;overflow-wrap:anywhere;unicode-bidi:plaintext}
      .gc-composer-route[data-attention]{color:var(--gc-warn)}
      .gc-route-list{min-width:0;max-width:100%;overflow-wrap:anywhere}
      .gc-route-list summary{cursor:pointer;color:var(--gc-accent-text)}
      .gc-route-list summary:focus-visible{outline:2px solid var(--gc-accent);outline-offset:2px}
      .gc-route-list ol{max-height:16dvh;overflow:auto;overscroll-behavior:contain;padding-inline-start:24px;margin:4px 0;color:var(--gc-ink)}
      .gc-footer-bar{flex-wrap:wrap;gap:6px;border-top:1px solid var(--gc-divider);padding:6px 0 0}
      .gc-mentions,.gc-send-tools{display:flex;align-items:center;flex-wrap:wrap;gap:5px;min-width:0}
      .gc-send-tools{margin-inline-start:auto}
      .gc-mention{width:auto;max-width:160px;min-height:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--gc-accent-text);background:var(--gc-tint);border-radius:999px}
      .gc-broadcast{
        display:flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;
        padding:3px 6px;border-radius:6px;
      }
      .gc-broadcast:has(input:checked){color:var(--gc-accent-text);background:var(--gc-tint)}
      .gc-broadcast input{margin:0;cursor:inherit}
      .gc-broadcast input,.gc-member-form input[type="radio"]{accent-color:var(--gc-accent)}
      .gc-composer .gc-primary{min-width:68px;padding-inline:14px;font-weight:680}
      .gc-composer .gc-primary:disabled{color:var(--gc-muted);background:var(--gc-panel);opacity:1}
      .gc-file-tools{display:flex;align-items:center;flex-wrap:wrap;gap:5px;min-width:0}
      .gc-file-button{width:auto;min-height:28px;padding:3px 8px;color:var(--gc-ink);background:var(--gc-surface);border-color:var(--gc-divider)}
      .gc-file-chips{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 5px;min-width:0}
      .gc-file-chip{
        display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;
        border:1px solid var(--gc-border);border-radius:7px;background:var(--gc-panel);padding:2px 4px 2px 7px;font-size:11px;
      }
      .gc-file-chip[data-status="missing"]{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
      .gc-file-chip[data-status="checking"]{opacity:.7}
      .gc-file-chip-preview{width:34px;height:28px;object-fit:contain;border-radius:4px}
      .gc-file-upload-error{max-width:260px;overflow-wrap:anywhere}
      .gc-file-chip-name{min-width:0;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-file-chip-remove{width:20px;height:20px;padding:0;border:0;border-radius:5px;background:transparent;color:inherit;cursor:pointer;font:inherit;line-height:1}
      .gc-file-chip-remove:hover{background:var(--gc-border)}
      .gc-file-chip-open{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:1px 2px;min-width:0;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-file-chip-open:hover{color:var(--gc-accent-text);text-decoration:underline}
      .gc-file-warning{flex-basis:100%;color:var(--dsw-alias-state-warn-primary);font-size:10px;overflow-wrap:anywhere}
      .gc-file-picker{width:min(620px,100%)}
      .gc-file-preview{width:min(820px,100%)}
      .gc-file-preview-body{
        box-sizing:border-box;max-height:min(58vh,560px);overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;
        margin:8px 0 0;padding:11px;border:1px solid var(--gc-border);border-radius:9px;background:var(--gc-panel);
        color:var(--gc-ink);font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;
      }
      .gc-file-preview-image{display:block;max-width:100%;max-height:min(58vh,560px);object-fit:contain;margin:10px auto}
      .gc-file-picker-list{max-height:min(45vh,360px);overflow:auto;border:1px solid var(--gc-border);border-radius:9px;margin:8px 0;padding:4px;background:var(--gc-panel)}
      .gc-file-result{
        display:flex;align-items:center;gap:7px;width:100%;min-height:32px;padding:5px 7px;border:1px solid transparent;
        border-radius:7px;background:transparent;color:inherit;font:inherit;text-align:start;cursor:pointer;
      }
      .gc-file-result:hover:not(:disabled){background:var(--gc-surface);border-color:var(--gc-border)}
      .gc-file-result:disabled{opacity:.62;cursor:default}
      .gc-file-result-kind{flex:none;width:42px;color:var(--gc-muted);font-size:10px}
      .gc-file-result-path{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-file-result-state{flex:none;margin-inline-start:auto;color:var(--gc-accent-text);font-size:10px}
      .gc-message-files{display:flex;align-items:flex-start;flex-wrap:wrap;gap:5px;margin-top:9px;min-width:0}
      .gc-message-file{
        display:inline-flex;align-items:center;gap:8px;min-height:34px;max-width:100%;padding:3px 9px 3px 4px;
        border:1px solid var(--gc-user-border);border-radius:9px;background:var(--gc-surface);color:var(--gc-accent-text);
        font:inherit;font-size:12px;font-weight:620;cursor:pointer;text-align:start;
      }
      .gc-message-file:hover{border-color:var(--gc-accent);background:var(--gc-tint);text-decoration:underline}
      .gc-message-file::before{
        content:"▤";display:grid;place-items:center;flex:none;width:24px;height:24px;
        border-radius:6px;background:var(--gc-tint);color:var(--gc-accent-text);
      }
      .gc-message-file-name{min-width:0;overflow-wrap:anywhere}
      .gc-message-file-with-preview{display:grid;justify-items:start;min-width:0;padding:4px 4px 5px;gap:5px}
      .gc-message-file-with-preview::before{display:none}
      .gc-message-file-with-preview .gc-message-file-name{padding-inline:5px}
      .gc-message-image{display:block;max-width:min(100%,360px);max-height:220px;object-fit:contain;border-radius:6px;background:var(--gc-canvas)}
      .gc-message-file-error{flex-basis:100%;color:var(--dsw-alias-state-warn-primary);font-size:10px;overflow-wrap:anywhere}
      .gc-badge{
        box-sizing:border-box;display:inline-block;max-width:100%;margin-inline-start:4px;padding:1px 5px;
        color:var(--gc-muted);background:var(--gc-panel);border-radius:5px;font-size:10px;white-space:nowrap;
      }
      .gc-error{color:var(--dsw-alias-state-warn-primary);white-space:pre-wrap;overflow-wrap:anywhere}
      .gc-modal-backdrop{
        box-sizing:border-box;position:fixed;inset:0;z-index:10000;padding:16px;display:grid;place-items:center;
        background:color-mix(in srgb,#101827 53%,transparent);
      }
      .gc-modal{
        box-sizing:border-box;width:min(790px,100%);max-height:calc(100dvh - 32px);overflow:auto;overscroll-behavior:contain;
        background:var(--gc-surface);color:var(--gc-ink);border:1px solid var(--gc-border);border-radius:16px;
        padding:20px 22px;box-shadow:0 20px 66px var(--gc-shadow);font-size:13px;line-height:1.5;overflow-wrap:anywhere;
      }
      .gc-modal-head{
        position:sticky;top:-20px;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:10px;
        margin:-20px -22px 14px;padding:15px 22px;background:var(--gc-rail);border-bottom:1px solid var(--gc-border);
      }
      .gc-modal-head .gc-title{margin:0;min-width:0}
      .gc-modal-head>.gc-button{flex:none}
      .gc-modal-section{margin:14px 0 0;padding:13px 14px;border:1px solid var(--gc-divider);border-radius:12px;min-width:0;background:var(--gc-canvas)}
      .gc-modal-section>.gc-subtitle:first-child{margin-top:0;color:var(--gc-ink)}
      .gc-modal .gc-stack,.gc-modal .gc-choice-field{margin:9px 0}
      .gc-settings-mode{border:0;padding:0;margin:9px 0;min-width:0}
      .gc-settings-mode-options{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:6px 10px}
      .gc-settings-summary{cursor:pointer;font-weight:650}
      .gc-settings-summary .gc-small{margin-inline-start:8px;font-weight:400}
      .gc-diagnostics{box-sizing:border-box;min-width:0;text-align:start;color:var(--gc-ink)}
      .gc-recovery>.gc-diagnostics,.gc-empty>.gc-diagnostics{width:min(100%,480px);margin:0}
      .gc-diagnostics .gc-diag-note{font-size:12px;line-height:1.55;color:var(--gc-muted);margin:8px 0;overflow-wrap:anywhere}
      .gc-diagnostics .gc-diag-text{display:block;margin-top:8px;height:clamp(130px,28dvh,300px);resize:vertical;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
      .gc-diagnostics .gc-modal-actions{justify-content:flex-start;align-items:center;margin-top:8px}
      .gc-diagnostics .gc-diag-feedback{font-size:12px;color:var(--gc-ok);overflow-wrap:anywhere}
      .gc-settings-member-list{
        max-height:min(42dvh,360px);overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;margin-top:8px;
      }
      .gc-workspace-path{overflow-wrap:anywhere}
      .gc-workspace-directory{padding:9px;border:1px solid var(--gc-user-border);border-radius:9px;background:var(--gc-surface)}
      .gc-workspace-directory-list{overflow:auto;max-height:155px;margin:6px 0}
      .gc-workspace-directory-list .gc-link{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-modal .gc-error{background:var(--gc-panel);border-inline-start:3px solid var(--dsw-alias-state-warn-primary);padding:7px 9px}
      .gc-field-label{font-size:11px;font-weight:625;color:var(--gc-muted);margin:0 0 4px}
      .gc-modal-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:7px;margin:12px 0 0}
      .gc-modal-actions .gc-remove-channel{margin-inline-end:auto;color:var(--gc-warn)}
      .gc-member-form{
        display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;align-items:center;
        margin:7px 0;padding:9px;border:1px solid var(--gc-divider);border-radius:10px;background:var(--gc-surface);
      }
      .gc-member-form label{display:flex;align-items:center;white-space:nowrap}
      .gc-create-info{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);column-gap:12px;align-items:start}
      .gc-create-info>:not(label){grid-column:1/-1;min-width:0}
      .gc-modal .gc-create-info>.gc-stack{min-width:0;margin:0 0 5px}
      .gc-create-options,.gc-create-roster{display:flex;align-items:center;flex-wrap:wrap;gap:8px;justify-content:space-between}
      .gc-create-options{margin-top:12px}
      .gc-create-options .gc-small{font-size:12px;flex:1 1 160px;overflow-wrap:anywhere}
      .gc-member-form.gc-draft-compact{grid-template-columns:minmax(0,2fr) minmax(0,3fr) auto;gap:6px 10px}
      .gc-draft-compact>.gc-row{grid-column:3;grid-row:1;align-self:end;min-height:32px}
      .gc-draft-compact>.gc-draft-field:nth-child(3),.gc-draft-summary{grid-column:1/-1}
      .gc-draft-summary{font-size:12px;line-height:1.45;overflow-wrap:anywhere;color:var(--gc-accent-text)}
      .gc-create-options>.gc-button[aria-expanded=true]{color:var(--gc-accent-text);background:var(--gc-tint)}
      .gc-replace-note{padding:10px 12px;margin:8px 0;border-radius:9px;border-inline-start:3px solid var(--gc-accent);background:var(--gc-tint);overflow-wrap:anywhere}
      .gc-replace-note p{margin:4px 0}
      .gc-member-form .gc-draft-field{display:flex;flex-direction:column;align-items:stretch;align-self:start;gap:4px;min-width:0;white-space:normal}
      .gc-draft-field>.gc-field-label{margin:0;font-size:12px}
      .gc-role-note,.gc-role-guide{min-width:0;overflow-wrap:anywhere;font-size:13px;line-height:1.55;color:var(--gc-ink)}
      .gc-role-note{grid-column:1/-1;border-inline-start:3px solid var(--gc-divider);padding:2px 10px}
      .gc-role-note p,.gc-role-guide p{margin:4px 0}
      .gc-role-guide{margin:8px 0;padding:7px 10px;border:1px solid var(--gc-divider);border-radius:8px;background:var(--gc-surface)}
      .gc-role-guide summary{cursor:pointer;font-weight:625;color:var(--gc-accent-text)}
      .gc-role-guide h4{margin:12px 0 4px}.gc-role-guide dl,.gc-role-guide dd{margin:0}
      .gc-role-guide dl>div{padding:7px 0;border-top:1px solid var(--gc-divider)}.gc-role-guide dt{font-weight:650}
      .gc-guide-example{color:var(--gc-muted)}
      .gc-new-menu{
        position:fixed;z-index:10001;min-width:180px;padding:5px;background:var(--gc-surface);
        color:var(--gc-ink);border:1px solid var(--gc-border);border-radius:10px;box-shadow:0 8px 24px var(--gc-shadow);
      }
      .gc-receipt-action{width:auto;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gc-button.gc-current{display:flex;align-items:center;gap:6px;max-width:min(36vw,400px);min-width:0;white-space:nowrap;font-size:13px;
        background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2)}
      .gc-current span{min-width:0;overflow:hidden;text-overflow:ellipsis}
      .gc-current span:first-child{flex:none;max-width:min(12vw,144px);font-weight:600}
      .gc-current b{flex:none;font-weight:500;color:var(--dsw-alias-state-business-primary)}
      .gc-lineage,.gc-handoff-chain{border-inline-start:2px solid var(--gc-border);margin:9px 0;padding-inline-start:10px}
      .gc-lineage-row{margin:8px 0}
      .gc-strip{
        box-sizing:border-box;border:1px solid var(--gc-border);border-radius:14px;background:var(--gc-surface);
        padding:7px 9px;margin-bottom:8px;min-width:0;
      }
      .gc-strip:not([data-active="true"]){background:transparent;border-color:transparent;padding-block:2px;margin-bottom:4px}
      .gc-strip-head,.gc-strip-actions,.gc-strip-counts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .gc-strip-head{justify-content:space-between;font-size:12px}
      .gc-strip-list{max-height:min(31vh,260px);overflow:auto;overscroll-behavior:contain;margin-top:5px}
      .gc-strip-item,.gc-history-row{
        background:var(--gc-surface);border:1px solid var(--gc-border);border-radius:8px;
        padding:7px 8px;margin:3px 0 5px;min-width:0;overflow-wrap:anywhere;
      }
      .gc-strip-item:focus-within{border-inline-start-color:var(--gc-accent)}
      .gc-strip-item[data-gc-tree-depth="0"]{border-inline-start:3px solid var(--gc-accent);padding-inline-start:10px}
      .gc-strip-item[data-task-status="waiting"]{border-inline-start-color:var(--gc-warn)}
      .gc-strip-actions .gc-button{font-size:11px;min-height:26px;padding:3px 7px}
      .gc-flex-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .gc-task-detail{white-space:pre-wrap;overflow-wrap:anywhere}
      .gc-answer-panel{
        padding:8px 10px;margin:8px 0 2px;background:var(--gc-warn-fill);
        border:1px solid color-mix(in srgb,var(--gc-warn) 24%,var(--gc-surface));border-radius:10px;
      }
      .gc-answer-panel .gc-choices{margin:5px 0 0}
      .gc-answer-panel .gc-answer-input{margin-top:5px}
      .gc-answer-panel .gc-task-actions{align-items:center}
      .gc-answer-panel .gc-answer-input{align-items:flex-end}
      .gc-answer-input label{display:grid;gap:3px;flex:1 1 150px;min-width:0}
      .gc-answer-input textarea{resize:vertical;min-height:44px;max-height:150px;line-height:1.55}
      .gc-attempts{margin:6px 0}
      .gc-attempts summary{cursor:pointer;width:fit-content;font-weight:600}
      .gc-task-actions{display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap;margin-top:7px}
      .gc-task-actions .gc-button,.gc-task-actions .gc-link{width:auto}
      .gc-task-actions .gc-input{flex:1 1 170px}
      .gc-dot{width:7px;height:7px;border-radius:50%;flex:none}
      .gc-attempt,.gc-blocker,.gc-handoff{border-top:1px solid var(--gc-border);margin-top:6px;padding-top:5px}
      .gc-blocker:first-of-type,.gc-handoff:first-of-type{border-top:0;padding-top:0}
      .gc-timing{display:flex;flex-wrap:wrap;gap:6px;margin:5px 0;color:var(--gc-muted);font-size:11px}
      .gc-timing span{white-space:nowrap;background:var(--gc-panel);border-radius:5px;padding:1px 5px;font-variant-numeric:tabular-nums}
      .gc-blockers{
        border-inline-start:3px solid var(--dsw-alias-state-warn-primary);padding:6px 9px;margin:6px 0;
        background:var(--gc-panel);border-radius:0 8px 8px 0;
      }
      .gc-task-ref{border:1px dashed var(--gc-border);border-radius:8px;padding:5px 7px;margin:4px 0}
      .gc-tree-head{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:6px}
      .gc-tree-heading{flex:1 1 180px;min-width:0}
      .gc-tree-title{font-size:13px;font-weight:650;line-height:1.35;margin:0 0 4px;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;max-height:calc(3 * 1.35em)}
      .gc-tree-title:focus{outline:1px solid var(--gc-accent);outline-offset:2px;border-radius:3px}
      .gc-tree-info,.gc-tree-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;min-width:0}
      .gc-tree-info .gc-badge{margin-inline-start:0}
      .gc-tree-actions{justify-content:flex-start}
      .gc-tree-actions .gc-button{font-size:11px}
      .gc-follow{padding:9px 10px;margin-top:7px;border-radius:9px;background:var(--gc-tint);overflow-wrap:anywhere}
      .gc-follow textarea{width:100%;min-height:56px;resize:vertical;box-sizing:border-box}
      .gc-follow .gc-task-actions{align-items:center;margin-top:0}
      .gc-follow .gc-select{max-width:100%;width:auto}
      .gc-follow .gc-small{line-height:1.55}
      .gc-revisions{padding:6px 0;overflow-wrap:anywhere}
      .gc-revisions summary{cursor:pointer;color:var(--gc-accent-text)}
      .gc-revisions p{margin:4px 0;white-space:pre-wrap}
      .gc-tree-branches{margin-block-start:6px;border-inline-start:1px solid var(--gc-border);padding-inline-start:10px}
      .gc-tree-branches[data-depth]:not([data-depth="0"]):not([data-depth="1"]):not([data-depth="2"]){padding-inline-start:4px}
      .gc-tree-branches>.gc-tree-row{margin-block:4px;border-color:var(--gc-divider);background:var(--gc-panel)}
      .gc-tree-detail{margin-block-start:7px;padding-block-start:6px;border-top:1px solid var(--gc-divider)}
      .gc-tree-ended-toggle{width:auto;margin-block-start:3px}
      .gc-task-files{margin-block:6px;padding-block:4px}
      .gc-history-list{min-height:0}
      .gc-history-tabs,.gc-history-pages,.gc-result-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;min-width:0}
      .gc-history-tabs .gc-button{font-size:12px}
      .gc-history-filters{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr)) auto;align-items:end;gap:8px;margin:12px 0}
      .gc-history-filters label{display:grid;min-width:0;gap:4px;font-size:12px;color:var(--gc-muted)}
      .gc-history-filters .gc-select{max-width:100%;color:var(--gc-ink);text-overflow:ellipsis}
      .gc-history-filters .gc-button{min-height:32px}
      .gc-history-pages{justify-content:center;margin-block:12px 0}
      .gc-history-list .gc-tree-row{scroll-margin-block-start:70px}
      .gc-history-list .gc-history-hit{background:var(--gc-tint);color:var(--gc-accent-text)}
      .gc-history-count{font-size:12px;color:var(--gc-muted);margin:9px 0}
      .gc-history-list .gc-result{padding:12px;margin-block:10px}
      .gc-result-meta bdi{min-width:0;overflow-wrap:anywhere;font-weight:650}
      .gc-result-meta .gc-small{margin-inline-start:auto}
      .gc-result .gc-result-text{margin:8px 0;white-space:pre-wrap;line-height:1.6;overflow-wrap:anywhere}
      .gc-result summary{cursor:pointer;color:var(--gc-accent-text)}
      .gc-result .gc-message-image{max-width:100%;max-height:160px}
      .gc-result .gc-task-actions{margin-top:8px}
      .gc-history-empty{padding:20px;text-align:center;color:var(--gc-muted);background:var(--gc-canvas);border-radius:10px}
      @media(max-width:600px){.gc-history-filters{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:320px){.gc-history-filters{grid-template-columns:minmax(0,1fr)}}
      .gc-member-admin{display:grid;gap:6px;min-width:0;padding:10px;border:1px solid var(--gc-divider);border-radius:10px;margin-top:8px;background:var(--gc-surface)}
      .gc-member-admin-title{margin:0 0 4px}
      .gc-member-admin-title .gc-input{font-weight:640}
      .gc-member-toolbar{display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:flex-end}
      .gc-choices{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0}
      .gc-choices .gc-button{width:auto}
      .gc-pick{display:grid;align-content:start;gap:8px;max-height:28vh;overflow:auto;padding:2px 4px 2px 0;margin:8px 0}
      .gc-pick-group{min-width:0;background:var(--gc-surface);border:1px solid var(--gc-border);border-radius:10px}
      .gc-pick-head{
        position:sticky;top:0;z-index:1;margin:0;padding:6px 10px;border-radius:9px 9px 0 0;
        border-bottom:1px solid var(--gc-border);background:var(--gc-tint);
      }
      .gc-pick-title{display:flex;align-items:baseline;gap:8px;margin:0;color:var(--gc-ink);font-size:13px;font-weight:700}
      .gc-pick-tag{color:var(--gc-accent-text);font-size:11px;font-weight:600;white-space:nowrap}
      .gc-pick-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gc-pick-path{
        display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;
        overflow:hidden;overflow-wrap:anywhere;color:var(--gc-muted);font-size:11px;
      }
      .gc-pick-row{display:flex;align-items:center;gap:8px;margin:2px 8px 2px 14px}
      .gc-pick-row+.gc-pick-row{border-top:1px solid var(--gc-divider)}
      .gc-pick-row>.gc-small{flex:none;white-space:nowrap}
      .gc-pick-row .gc-link{width:auto;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gc-member-options{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
      .gc-member-options .gc-select{width:auto;flex:1 1 124px}
      .gc-bulk .gc-small{font-size:12px;line-height:1.55}
      .gc-bulk .gc-row{flex-wrap:wrap;margin:8px 0}
      .gc-bulk-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,184px),1fr));gap:4px;max-height:26dvh;overflow:auto;padding:4px;overscroll-behavior:contain}
      .gc-bulk-pick{display:flex;align-items:center;gap:6px;min-width:0;padding:6px 8px;border-radius:7px;background:var(--gc-surface);overflow-wrap:anywhere;cursor:pointer}
      .gc-bulk-pick:has(:checked){background:var(--gc-tint)}
      .gc-bulk-pick:has(:disabled){color:var(--gc-muted);cursor:default}
      .gc-bulk-pick input{flex:none;accent-color:var(--gc-accent);margin:0}
      .gc-bulk-pick .gc-small{margin-inline-start:auto}
      .gc-bulk-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,163px),1fr));gap:0 8px}
      .gc-bulk-fields label{min-width:0}
      .gc-bulk-diff{margin-top:8px;max-height:36dvh;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere}
      .gc-bulk-diff>div{padding:8px 10px;border-radius:8px;margin-bottom:5px;background:var(--gc-surface)}
      .gc-bulk-diff strong{display:block;margin-bottom:3px}
      .gc-bulk-diff b{font-weight:600;color:var(--gc-accent-text)}
      .gc-bulk-risk{margin:8px 0;color:var(--gc-warn);background:var(--gc-warn-fill);padding:9px;border-radius:8px}
      .gc-member-option-resets{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;margin-inline-start:auto}
      .gc-discussion-turn{border-inline-start:2px solid var(--gc-border);padding:5px 0 5px 10px;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}
      .gc-task-status[data-status="done"],.gc-task-status[data-status="completed"]{color:var(--gc-ok);background:var(--gc-ok-fill)}
      .gc-suspect{color:var(--gc-warn);background:var(--gc-warn-fill);border-color:color-mix(in srgb,var(--gc-warn) 30%,transparent)}
      .gc-activity-warning{flex:none}
      .gc-activity-person .gc-live-status{display:flex;align-items:center;gap:4px}
      .gc-live-action{min-width:0;overflow:hidden;text-overflow:ellipsis}
      .gc-activity-duration{flex:none;font-variant-numeric:tabular-nums}
      .gc-task-status[data-status="waiting"],.gc-task-status[data-status="paused"]{color:var(--gc-warn);background:var(--gc-warn-fill)}
      .gc-task-status[data-status="delivering"]{color:var(--gc-accent-text);background:var(--gc-tint)}
      @container gc-reading (max-width:725px){
        .gc-header{align-items:flex-start;flex-direction:column;gap:7px}
        .gc-identity{flex:0 1 auto;max-width:100%}
        .gc-header-actions{justify-content:flex-start}
      }
      @container gc-shell (max-width:720px){
        .gc-header{align-items:flex-start;flex-direction:column;gap:7px}
        .gc-header-actions{justify-content:flex-start}
        .gc-identity{max-width:100%}
        .gc-sidebar{padding:8px;flex-basis:143px}
        .gc-mine{max-width:95%}
      }
      @container gc-shell (max-width:675px){
        .gc-sidebar{
          flex:0 0 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px;
          border-inline-end:0;border-bottom:1px solid var(--gc-border);padding:4px 8px;
        }
        .gc-sidebar-top{grid-column:2;grid-row:1;padding:0}
        .gc-sidebar-top .gc-title{display:none}
        .gc-nav-list,.gc-roster{display:flex;max-width:100%;overflow:auto;scrollbar-width:thin}
        .gc-nav-list{grid-column:1;grid-row:1}
        .gc-nav-group,.gc-nav-items{display:flex;flex:none;align-items:center}
        .gc-nav-group+.gc-nav-group{margin-block-start:0;border-inline-start:1px solid var(--gc-divider);padding-inline-start:5px}
        .gc-nav-list .gc-nav-heading{width:auto;flex:none;max-width:160px}
        .gc-nav-row[data-drop]{box-shadow:inset -2px 0 var(--gc-accent)}
        .gc-nav-row[data-drop=before]{box-shadow:inset 2px 0 var(--gc-accent)}
        .gc-nav-row{flex:none;max-width:185px}
        .gc-roster{grid-column:1;grid-row:2}
        .gc-roster>.gc-roster-item{flex:none}
        .gc-roster .gc-roster-entry[data-drop=before]{box-shadow:inset 2px 0 var(--gc-accent)}
        .gc-roster .gc-roster-entry[data-drop=after]{box-shadow:inset -2px 0 var(--gc-accent)}
        .gc-sidebar .gc-add-member{grid-column:2;grid-row:2;width:auto;margin:0}
        .gc-sidebar-label{display:none}
        .gc-nav-entry,.gc-roster-entry{width:auto;max-width:155px;flex:none;min-height:26px;padding:2px 5px}
        .gc-roster-entry .gc-avatar{width:19px;height:19px;border-radius:6px;--gc-ring-rx:8.8}
        .gc-shell-narrow{flex-direction:column}
        .gc-header{padding:8px 10px;gap:5px}
        .gc-identity{flex:0 1 auto}
        .gc-channel-tools .gc-button{min-height:27px;padding:3px 6px}
        .gc-channel-mark{width:30px;height:30px;font-size:17px;border-radius:8px}
        .gc-messages{padding-block:8px}
        .gc-footer{padding-bottom:6px}
        .gc-strip-list{max-height:24vh}
      }
      :is(.gc-wrap,.gc-palette-swatch)[data-palette="sage"]{
        --gc-accent:light-dark(#276954,#78c6a8);
        --gc-accent-text:light-dark(#1b5d49,#a3dbcb);
        --gc-solid:light-dark(#286c57,#2c715c);
        --gc-surface:light-dark(#fdfcf8,#222825);
        --gc-canvas:light-dark(#f7f6f0,#1b211e);
        --gc-panel:light-dark(#edece4,#252c28);
        --gc-rail:light-dark(#f1efe7,#1c231f);
        --gc-tint:light-dark(#e1ede5,#2b4238);
        --gc-user:var(--gc-surface);
      }
      :is(.gc-wrap,.gc-palette-swatch)[data-palette="graphite"]{
        --gc-accent:light-dark(#4b5868,#b3c0cd);--gc-accent-text:light-dark(#364252,#d4dce6);--gc-solid:light-dark(#435267,#4a5b71);
        --gc-surface:light-dark(#fcfcfd,#23262a);--gc-canvas:light-dark(#f2f3f5,#1b1e22);
        --gc-panel:light-dark(#ebedf1,#262a30);--gc-rail:light-dark(#e7eaee,#20242a);
        --gc-tint:light-dark(#e3e8ee,#303946);
      }
      :is(.gc-wrap,.gc-palette-swatch)[data-palette="amber"]{
        --gc-accent:light-dark(#975420,#eba86f);--gc-accent-text:light-dark(#783b13,#ffc997);--gc-solid:light-dark(#995425,#854b29);
        --gc-surface:light-dark(#fffaf3,#2b241e);--gc-canvas:light-dark(#f8efe2,#221c17);
        --gc-panel:light-dark(#f3e6d3,#30271f);--gc-rail:light-dark(#efe2ce,#29211a);
        --gc-tint:light-dark(#f6e2c9,#463122);
      }
      :is(.gc-wrap,.gc-palette-swatch)[data-palette="violet"]{
        --gc-accent:light-dark(#694ba9,#bda4f4);--gc-accent-text:light-dark(#53358d,#d8c8ff);--gc-solid:light-dark(#6946a5,#62468f);
        --gc-surface:light-dark(#fcfaff,#282330);--gc-canvas:light-dark(#f3eff8,#201c27);
        --gc-panel:light-dark(#ede6f5,#2d2638);--gc-rail:light-dark(#eae3f2,#262130);
        --gc-tint:light-dark(#eee4fa,#3b2e50);
      }
      .gc-workspace>[hidden]{display:none}
      .gc-channel-background{
        position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
        pointer-events:none;user-select:none;
      }
      .gc-message-area[data-background] .gc-messages{
        position:relative;background:color-mix(in srgb,var(--gc-canvas) 80%,transparent);
      }
      .gc-wrap:is([data-task-position="top"],[data-task-position="left"],[data-task-position="right"],[data-task-position="full"],[data-appearance="focus"]) .gc-task-area{
        width:100%;min-height:0;margin:0;padding:9px 12px;overflow:auto;
        overscroll-behavior:contain;max-height:min(29dvh,240px);
        border-bottom:1px solid var(--gc-divider);background:var(--gc-panel);
      }
      .gc-wrap[data-appearance="conversation"][data-task-position="composer"] .gc-task-area{
        overflow:auto;overscroll-behavior:contain;
      }
      .gc-wrap[data-appearance="focus"][data-task-position="composer"] .gc-task-area{
        width:var(--gc-track-width);margin-inline:auto;border:1px solid var(--gc-divider);border-radius:8px 8px 0 0;
      }
      .gc-wrap:is([data-task-position="top"],[data-task-position="left"],[data-task-position="right"],[data-task-position="full"],[data-appearance="focus"]) .gc-strip{
        padding:0;margin:0;background:transparent;border:0;
      }
      .gc-wrap:is([data-task-position="top"],[data-task-position="left"],[data-task-position="right"],[data-task-position="full"],[data-appearance="focus"]) .gc-strip-head{
        position:sticky;top:-9px;z-index:1;background:var(--gc-panel);
        padding:5px 0 7px;border-bottom:1px solid var(--gc-divider);
      }
      .gc-wrap:is([data-task-position="top"],[data-task-position="left"],[data-task-position="right"],[data-task-position="full"],[data-appearance="focus"]) .gc-strip-list{
        max-height:none;overflow:visible;margin-top:8px;
      }
      .gc-wrap[data-appearance="focus"] .gc-messages{padding-top:8px}
      .gc-wrap[data-appearance="focus"] .gc-message{
        width:auto;max-width:none;min-width:0;margin:0;border:0;border-radius:0;
        padding:10px 11px 10px 43px;box-shadow:none;background:transparent;
        border-block-end:1px solid var(--gc-divider);
      }
      .gc-wrap[data-appearance="focus"] .gc-message-meta:has(>.gc-message-avatar){margin-inline-start:-35px}
      .gc-wrap[data-appearance="focus"] .gc-message-avatar{position:relative;inset:auto;flex:none;border-radius:6px;--gc-ring-rx:6.2}
      .gc-wrap[data-appearance="focus"] .gc-message[data-kind="assignment"]{background:var(--gc-tint);border-inline-start:2px solid var(--gc-accent)}
      .gc-wrap[data-appearance="focus"] .gc-message[data-kind="result"]{border-inline-start:2px solid var(--gc-ok)}
      .gc-wrap[data-appearance="focus"] .gc-message[data-kind="question"]:not([data-question-closed]){
        background:var(--gc-warn-fill);border-inline-start:2px solid var(--gc-warn)
      }
      .gc-wrap[data-appearance="focus"] .gc-composer{border-radius:8px;box-shadow:none}
      .gc-wrap[data-task-position="top"] .gc-task-area{max-height:min(32dvh,285px)}
      .gc-wrap[data-task-position="full"] .gc-task-area{
        width:calc(100% - 24px);max-width:880px;max-height:none;margin-inline:auto;
        background:transparent;border:0;
      }
      .gc-wrap[data-task-position="full"] .gc-strip-head{background:var(--gc-canvas)}
      .gc-focus-tabs{
        flex:none;display:flex;align-items:center;gap:4px;padding:5px 12px;
        background:var(--gc-surface);border-bottom:1px solid var(--gc-divider);
      }
      .gc-focus-tabs .gc-button{border-color:transparent;background:transparent}
      .gc-focus-tabs .gc-button[aria-pressed="true"]{background:var(--gc-tint);color:var(--gc-accent-text);border-color:var(--gc-user-border)}
      @container gc-reading (min-width:780px){
        .gc-wrap[data-task-position="top"] .gc-strip-list{
          display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:8px;
        }
      }
      @container gc-reading (min-width:880px){
        .gc-wrap:is([data-task-position="left"],[data-task-position="right"]) .gc-workspace{
          --gc-task-side-width:clamp(245px,26cqi,340px);
          --gc-reading-span:calc(100cqi - var(--gc-task-side-width));
        }
        .gc-wrap[data-task-position="left"] .gc-workspace{
          grid-template:"tasks messages" minmax(48px,1fr) "tasks composer" auto / var(--gc-task-side-width) minmax(0,1fr);
        }
        .gc-wrap[data-task-position="right"] .gc-workspace{
          grid-template:"messages tasks" minmax(48px,1fr) "composer tasks" auto / minmax(0,1fr) var(--gc-task-side-width);
        }
        .gc-wrap:is([data-task-position="left"],[data-task-position="right"]) .gc-task-area{
          max-height:none;border-bottom:0;padding:13px 12px;
        }
        .gc-wrap[data-task-position="left"] .gc-task-area{border-right:1px solid var(--gc-divider)}
        .gc-wrap[data-task-position="right"] .gc-task-area{border-left:1px solid var(--gc-divider)}
        .gc-wrap:is([data-task-position="left"],[data-task-position="right"]) .gc-strip-head{top:-13px}
      }
      @container gc-reading (880px <= width <= 1100px){
        .gc-wrap:is([data-task-position="left"],[data-task-position="right"]) .gc-workspace{
          --gc-reading-edge:12px;--gc-track-width:calc(var(--gc-reading-span) - 24px);
        }
        .gc-wrap:is([data-task-position="left"],[data-task-position="right"]) .gc-width-handle{display:none}
      }
      .gc-appearance{
        min-width:0;margin:14px 0 0;padding:9px 12px 11px;
        border:1px solid var(--gc-divider);border-radius:10px;background:var(--gc-canvas);
      }
      .gc-appearance legend{color:var(--gc-ink);font-weight:700;padding-inline:4px}
      .gc-appearance-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px}
      .gc-appearance-choice{
        display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:8px;
        padding:9px;border:1px solid var(--gc-divider);border-radius:8px;background:var(--gc-surface);cursor:pointer;
      }
      .gc-appearance-choice:has(:checked){border-color:var(--gc-accent);background:var(--gc-tint)}
      .gc-appearance-choice:focus-within{outline:2px solid var(--gc-accent);outline-offset:1px}
      .gc-appearance-choice input{margin:3px 0 0;accent-color:var(--gc-accent)}
      .gc-appearance-choice strong,.gc-appearance-choice .gc-small{display:block}
      .gc-palette-options{display:flex;flex-wrap:wrap;gap:6px}
      .gc-palette-options .gc-appearance-choice{display:flex;align-items:center;gap:6px}
      .gc-palette-options input{margin:0}
      .gc-palette-swatch{
        box-sizing:border-box;width:15px;height:15px;flex:none;border:1px solid var(--gc-border);border-radius:50%;
        background:linear-gradient(135deg,var(--gc-accent) 50%,var(--gc-canvas) 50%);
      }
      .gc-background-choices{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      .gc-background-preview{width:66px;height:40px;object-fit:cover;border:1px solid var(--gc-border);border-radius:5px}
      .gc-appearance-note{margin:7px 0 0}
      .gc-appearance-background{min-width:0;margin:10px 0 0;padding:6px 0 0;border:0;border-block-start:1px solid var(--gc-divider)}
      .gc-appearance-background>legend{padding:0 6px 0 0;font-weight:600}
      @media(max-width:650px){
        .gc-modal-backdrop{padding:8px}
        .gc-modal{max-height:calc(100dvh - 16px);padding:12px}
        .gc-modal-head{top:-12px;margin:-12px -12px 10px;padding:10px 12px}
        .gc-modal-section{padding:9px}
        .gc-member-form{grid-template-columns:repeat(2,minmax(0,1fr))}
        .gc-create-info,.gc-member-form.gc-draft-compact{grid-template-columns:minmax(0,1fr)}
        .gc-draft-compact>.gc-row{grid-column:1;grid-row:auto;justify-content:space-between}
        .gc-create-info{row-gap:4px}
      }
      @media(max-width:430px){.gc-create-roster~.gc-member-form{grid-template-columns:minmax(0,1fr)}}
      @media(prefers-reduced-motion:reduce){.gc-button,.gc-link{transition:none}}
    `

    const CHANNEL_APPEARANCES_STORAGE = 'dsh.group-channel.appearancePreferences'
    const LEGACY_CHANNEL_APPEARANCES_STORAGE = 'dsh.group-channel.appearances'
    const CHANNEL_LAYOUTS = ['conversation', 'focus']
    const CHANNEL_TASK_POSITIONS = ['auto', 'left', 'right', 'top', 'composer']
    const CHANNEL_PALETTES = ['blue', 'sage', 'graphite', 'amber', 'violet']
    const DEFAULT_APPEARANCE = { layout: 'conversation', palette: 'blue', taskPosition: 'auto', composerLocked: false, activityCollapsed: false }

    function readChannelAppearances() {
      try {
        const saved = window.localStorage.getItem(CHANNEL_APPEARANCES_STORAGE)
        if (saved === null) {
          const legacy = JSON.parse(window.localStorage.getItem(LEGACY_CHANNEL_APPEARANCES_STORAGE) ?? '{}')
          return Object.fromEntries(Object.entries(legacy)
            .filter(([id, layout]) => CHANNEL_ID.test(id) && layout === 'workbench')
            .map(([id]) => [id, { ...DEFAULT_APPEARANCE, palette: 'sage', taskPosition: 'left' }]))
        }
        return Object.fromEntries(Object.entries(JSON.parse(saved))
          .filter(([id, preference]) => CHANNEL_ID.test(id) && preference && typeof preference === 'object')
          .map(([id, { layout, palette, taskPosition, composerLocked, activityCollapsed }]) => [id, {
            layout: CHANNEL_LAYOUTS.includes(layout) ? layout : DEFAULT_APPEARANCE.layout,
            palette: CHANNEL_PALETTES.includes(palette) ? palette : DEFAULT_APPEARANCE.palette,
            taskPosition: CHANNEL_TASK_POSITIONS.includes(taskPosition) ? taskPosition
              : layout === 'workbench' ? 'left' : layout === 'overview' ? 'top' : DEFAULT_APPEARANCE.taskPosition,
            composerLocked: composerLocked === true,
            activityCollapsed: activityCollapsed === true,
          }]))
      } catch {
        return {}
      }
    }

    const BROADCAST_CHANNELS_STORAGE = 'dsh.group-channel.broadcastChannels'

    function readBroadcastChannels() {
      try {
        const ids = JSON.parse(window.localStorage.getItem(BROADCAST_CHANNELS_STORAGE) ?? '[]')
        return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string' && CHANNEL_ID.test(id)) : [])
      } catch {
        return new Set()
      }
    }

    const NAVIGATION_COLLAPSED_STORAGE = 'dsh.group-channel.navigationCollapsed'
    // A draft belongs to this workspace, channel and anchor, never its display name.
    function composerDraftKey(workspaceId, channelId, sessionId) {
      const ids = [workspaceId, channelId, sessionId]
      return ids.every(id => typeof id === 'string' && id.length > 0)
        ? 'dsh.group-channel.composer.v1:' + JSON.stringify(ids) : null
    }

    // One store per window. The optional browser entry is just a string (an
    // empty string remembers consent after send). Never serialize panel state.
    function createComposerDrafts(storage, defer = setTimeout, cancel = clearTimeout) {
      const entries = new Map()
      function get(key) {
        if (entries.has(key)) return entries.get(key)
        const listeners = new Set()
        let last = null, timer = null, retired = false
        let snapshot = { text: '', persist: false, error: '', revision: 0 }
        if (key) {
          try {
            last = storage().getItem(key)
            if (typeof last === 'string') snapshot = { ...snapshot, text: last, persist: true }
          } catch { snapshot = { ...snapshot, error: 'unavailable' } }
        }
        const update = change => {
          snapshot = { ...snapshot, ...change }
          for (const notify of listeners) notify()
        }
        const stop = () => {
          if (timer !== null) cancel(timer)
          timer = null
        }
        const disable = () => {
          stop()
          try {
            storage().removeItem(key)
            last = null
            update({ persist: false, error: '' })
            return true
          } catch {
            update({ persist: false, error: 'cleanup' })
            return false
          }
        }
        const flush = () => {
          stop()
          if (retired || !snapshot.persist || snapshot.text === last) return
          try {
            // A second window may have cleared this draft or withdrawn consent.
            if (storage().getItem(key) !== last) {
              update({ persist: false, error: 'changed' })
              return
            }
            storage().setItem(key, snapshot.text)
            last = snapshot.text
          } catch {
            // Prefer deleting the previous, stale draft over silently restoring it.
            if (disable()) update({ error: 'saveFailed' })
          }
        }
        const setPersist = enabled => {
          if (retired || !key) return
          if (!enabled) return disable()
          try {
            storage().setItem(key, snapshot.text)
            last = snapshot.text
            update({ persist: true, error: '' })
          } catch { update({ persist: false, error: snapshot.error === 'cleanup' ? 'cleanup' : 'saveFailed' }) }
        }
        const edit = text => {
          if (retired || !key || typeof text !== 'string' || text === snapshot.text) return
          stop()
          update({ text, revision: snapshot.revision + 1 })
          if (snapshot.persist) {
            if (!text) flush()
            else timer = defer(flush, 300)
          }
        }
        const entry = {
          getSnapshot: () => snapshot,
          subscribe(notify) { listeners.add(notify); return () => listeners.delete(notify) },
          edit, setPersist, flush,
          delivered(revision) {
            // A remounted composer may already contain a newer draft.
            if (revision === snapshot.revision) edit('')
          },
          retire() {
            retired = true
            stop()
            snapshot = { ...snapshot, text: '', revision: snapshot.revision + 1 }
            entries.delete(key)
            return disable()
          },
        }
        entries.set(key, entry)
        return entry
      }
      return {
        get,
        drop: key => !key || get(key).retire(),
        flushAll: () => { for (const entry of entries.values()) entry.flush() },
      }
    }

    const composerDrafts = createComposerDrafts(() => window.localStorage)

    function removeComposerDraft(ctx, workspaceId, channelId, sessionId) {
      const key = readCursorKey({ workspaceId, channel: { id: channelId, sessionId } })
      loungeSessions.delete(key)
      if (!rosterPreferences.drop(rosterStorageKey(workspaceId, channelId, sessionId))) {
        ctx.contextMenus.notify(textFor(ctx, 'roster.clearFailed'))
      }
      if (!composerDrafts.drop(composerDraftKey(workspaceId, channelId, sessionId))) {
        ctx.contextMenus.notify(textFor(ctx, 'composer.cleanup'))
      }
    }

    let navigationInitiallyCollapsed = false
    try {
      navigationInitiallyCollapsed = window.localStorage.getItem(NAVIGATION_COLLAPSED_STORAGE) === 'true'
    } catch {
      // The channel list starts open when local storage is unavailable.
    }

    // Separate the pinned section from the workspace order: unpinning restores
    // the original slot. No paths, titles or channel content are stored here.
    const CHANNEL_NAV_STORAGE = 'dsh.group-channel.navigation.v1'
    function navKey(row) {
      return JSON.stringify([row.workspaceId, row.channel.id, row.channel.sessionId])
    }

    function navPreferences(data) {
      const ids = values => [...new Set((Array.isArray(values) ? values : []).filter(v => typeof v === 'string' && v))]
      return { pinned: ids(data?.pinned), order: ids(data?.order), collapsed: ids(data?.collapsed) }
    }

    function channelNavigation(rows, preferences, counts, selected, fallback) {
      const pinned = new Map(preferences.pinned.map((key, i) => [key, i]))
      const order = new Map(preferences.order.map((key, i) => [key, i]))
      const workspaceNames = new Map(), groups = new Map(), entries = new Map()
      const names = new Map()
      for (const row of rows) {
        if (!row.channel || workspaceNames.has(row.workspaceId)) continue
        const name = row.workspaceName || fallback
        workspaceNames.set(row.workspaceId, name)
        names.set(name, (names.get(name) ?? 0) + 1)
      }
      const starred = { id: null, pinned: true, items: [] }
      const indexes = new Map()
      for (const [id, name] of workspaceNames) {
        const index = (indexes.get(name) ?? 0) + 1
        indexes.set(name, index)
        // Prefix the disambiguator: the end of a long name may be clipped.
        const label = names.get(name) > 1 ? `${index} · ${name}` : name
        groups.set(id, { id, label, pinned: false, collapsed: preferences.collapsed.includes(id), items: [] })
      }
      for (const row of rows) {
        if (!row.channel) continue
        const key = navKey(row)
        if (entries.has(key)) continue
        const workspace = groups.get(row.workspaceId)
        const group = pinned.has(key) ? starred : workspace
        const entry = { key, row, workspace: workspace.label, group, selected: row.channel.sessionId === selected,
          ...(counts.get(readCursorKey(row)) ?? { unread: 0, waiting: 0 }) }
        group.items.push(entry)
        entries.set(key, entry)
      }
      const sections = [starred, ...groups.values()].filter(group => group.items.length)
      for (const group of sections) {
        const ranks = group.pinned ? pinned : order
        group.items.sort((a, b) => (ranks.get(a.key) ?? ranks.size) - (ranks.get(b.key) ?? ranks.size))
        group.unread = 0
        group.waiting = 0
        group.items.forEach((entry, index) => {
          entry.index = index
          if (entry.selected) group.current = entry.row.channel.name
          group.unread += entry.unread
          group.waiting += entry.waiting
        })
      }
      return { sections, entries }
    }

    function moveChannel(preferences, entries, key, targetKey) {
      const item = entries.get(key), target = entries.get(targetKey)
      if (!item || !target || item === target || item.group !== target.group) return preferences
      const field = item.group.pinned ? 'pinned' : 'order'
      const ids = item.group.items.map(entry => entry.key)
      const visible = new Set(ids)
      ids.splice(item.index, 1)
      ids.splice(target.index, 0, key)
      // Retain positions for other workspaces and temporarily unreadable rows.
      let cursor = 0
      const next = preferences[field].map(id => visible.has(id) ? ids[cursor++] : id)
      return { ...preferences, [field]: next.concat(ids.slice(cursor)) }
    }

    function changeChannelNav(preferences, action, key) {
      const without = ids => ids.filter(id => id !== key)
      switch (action) {
        case 'collapse': return { ...preferences, collapsed: [...without(preferences.collapsed), key] }
        case 'expand': return { ...preferences, collapsed: without(preferences.collapsed) }
        case 'pin': return { ...preferences, pinned: [key, ...without(preferences.pinned)] }
        case 'unpin': return { ...preferences, pinned: without(preferences.pinned) }
        case 'remove': return { ...preferences, pinned: without(preferences.pinned), order: without(preferences.order) }
        default: return preferences
      }
    }

    function readChannelNav() {
      try { return navPreferences(JSON.parse(window.localStorage.getItem(CHANNEL_NAV_STORAGE))) }
      catch { return navPreferences() }
    }

    function saveChannelNav(ctx, next) {
      if (next === appStore.snapshot.channelNav) return
      appStore.update({ channelNav: next })
      try { window.localStorage.setItem(CHANNEL_NAV_STORAGE, JSON.stringify(next)) }
      catch { ctx.contextMenus.notify(textFor(ctx, 'nav.local')) }
    }

    const appStore = {
      snapshot: {
        channelNav: readChannelNav(),
        navigationCollapsed: navigationInitiallyCollapsed, channelAppearances: readChannelAppearances(),
        broadcastChannels: readBroadcastChannels(),
        selectedChannelId: '', jumpMessageId: '', refreshToken: 0, openSequence: 0,
      },
      listeners: new Set(),
      getSnapshot() { return this.snapshot },
      subscribe(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
      },
      update(change) {
        this.snapshot = { ...this.snapshot, ...change }
        for (const listener of this.listeners) listener()
      },
    }

    function toggleChannelNavigation() {
      const navigationCollapsed = !appStore.snapshot.navigationCollapsed
      appStore.update({ navigationCollapsed })
      try {
        window.localStorage.setItem(NAVIGATION_COLLAPSED_STORAGE, String(navigationCollapsed))
      } catch {
        // The current view still responds when local storage is unavailable.
      }
    }

    function setChannelBroadcast(channelId, enabled) {
      const broadcastChannels = new Set(appStore.snapshot.broadcastChannels)
      if (enabled) broadcastChannels.add(channelId)
      else broadcastChannels.delete(channelId)
      appStore.update({ broadcastChannels })
      try {
        window.localStorage.setItem(BROADCAST_CHANNELS_STORAGE, JSON.stringify([...broadcastChannels]))
      } catch {
        // 投递模式在当前页面仍可切换。
      }
    }

    function setChannelAppearance(channelId, change) {
      const channelAppearances = { ...appStore.snapshot.channelAppearances }
      const current = channelAppearances[channelId] ?? DEFAULT_APPEARANCE
      const next = { ...current, ...change }
      if (Object.keys(DEFAULT_APPEARANCE).every(key => next[key] === DEFAULT_APPEARANCE[key])) delete channelAppearances[channelId]
      else channelAppearances[channelId] = next
      appStore.update({ channelAppearances })
      try {
        window.localStorage.setItem(CHANNEL_APPEARANCES_STORAGE, JSON.stringify(channelAppearances))
      } catch {
        // A browser without local storage can still switch the current view.
      }
    }

    function openChannel(channelId = appStore.snapshot.selectedChannelId) {
      appStore.update({ selectedChannelId: channelId, jumpMessageId: '', openSequence: appStore.snapshot.openSequence + 1 })
    }

    const channelSessions = new Map()

    function openChannelSession(ctx, channel, jumpMessageId = '', settings = null) {
      const anchor = channel.sessionId
      channelSessions.set(anchor, channel.id)
      ctx.uiWorkspace.openSession(anchor)
      appStore.update({
        selectedChannelId: channel.id, jumpMessageId, pendingSettings: settings && { sessionId: anchor, view: settings },
        openSequence: appStore.snapshot.openSequence + 1,
      })
    }

    function useAppState() {
      return React.useSyncExternalStore(appStore.subscribe.bind(appStore), appStore.getSnapshot.bind(appStore), appStore.getSnapshot.bind(appStore))
    }

    // A one-second clock for live task durations. Closed task details do not
    // schedule a timer, so history rows stay still.
    function useNow(active) {
      const [now, setNow] = React.useState(() => Date.now())
      React.useEffect(() => {
        if (!active) return undefined
        setNow(Date.now())
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
      }, [active])
      return now
    }

    function errorText(error) {
      return error && error.message ? error.message : String(error)
    }

    // Key labels for the interface added in this round. The Host locale service
    // picks the active language; the zh dictionary doubles as the fallback when a
    // page has no locale service.
    const LOCALE_NS = 'groupChannel'
    const dictionaries = {
      zh: {
        'lounge.modes': '频道模式', 'lounge.work': '工作', 'lounge.seminar': '研讨', 'lounge.chat': '闲聊',
        'lounge.workHint': '派发任务、跟踪进度与交付', 'lounge.seminarHint': '轮流讨论，最后一次由组长总结', 'lounge.chatHint': '自由接话，不创建任务',
        'lounge.active': '{mode}进行中', 'lounge.pausedTab': '{mode}已暂停', 'lounge.switch': '切换模式会先暂停本轮',
        'lounge.running': '进行中', 'lounge.paused': '已暂停', 'lounge.done': '本轮完成', 'lounge.ended': '已结束',
        'lounge.calls': '{used}/{limit} 次', 'lounge.skip': '跳过 {count} 次', 'lounge.tokens': '累计 {count} tokens', 'lounge.unknown': 'tokens 未知',
        'lounge.speaking': '{name} 正在发言…', 'lounge.speaker': '发言人', 'lounge.first': '首位', 'lounge.next': '下一位', 'lounge.auto': '组长优先',
        'lounge.onSend': '插话后发言', 'lounge.scheduled': '沿用安排', 'lounge.partial': '已报告 {count} tokens（部分未知）',
        'lounge.recheck': '轮次或状态已变化，草稿已保留。请核对后点击发送按钮。', 'lounge.reconfirm': '轮次或状态已变，确定按当前状态发送？此操作可能开启新一轮并产生费用。',
        'lounge.pause': '暂停', 'lounge.resume': '继续', 'lounge.end': '结束本轮', 'lounge.summarize': '请组长总结', 'lounge.summary': '组长总结',
        'lounge.new': '新一轮', 'lounge.start': '开始{mode}', 'lounge.interject': '插话', 'lounge.append': '补充发言', 'lounge.limit': '最多次数',
        'lounge.chatIntro': '聊点什么？', 'lounge.chatPrompt': '发起话题，成员可以接话，也可以跳过。可指定首位发言人，随时插话或暂停。',
        'lounge.seminarIntro': '想一起探讨什么？', 'lounge.seminarPrompt': '输入议题，让成员交流观点，组长用最后一次机会总结。只选 1 次时直接总结。',
        'lounge.newText': '输入{mode}话题…', 'lounge.moreText': '补充观点或改变话题…', 'lounge.fresh': '新话题，不带上文',
        'lounge.freshHint': '从这条消息重新开始上下文，旧记录仍可见。', 'lounge.privacy': '仅文字 · 不派工、不调用工具 · 每次发言可能产生模型费用',
        'lounge.detail': '各模式独立保留最近 200 条。向当前发言者的模型提供同模式近期内容（最多 16 条、8000 字）、成员名和该成员简介；不带附件、私聊或工作消息。开启新话题会重置后续上下文，不删除记录。',
        'lounge.cost': '每次输出上限 768 tokens，研讨总结 1024。跳过、失败、打断和总结均计次数。切换模式会暂停，切换频道仍可能在后台继续并产生费用。',
        'lounge.background': '切换频道仍会继续 · 切换模式会暂停', 'lounge.break': '插话会打断当前发言，已请求的次数不退回。',
        'lounge.keepPaused': '补充后仍暂停。可选下一位再点「继续」。', 'lounge.exhausted': '次数已用完，请等待本轮结束或手动结束后开启新一轮。',
        'lounge.lead': '请先指定一位已就绪、未归档的组长。', 'lounge.missing': '所选成员已不可用，请重新选择。', 'lounge.sync': '已提交，正在同步…',
        'lounge.foreign': '另一个模式正在运行，请先暂停或结束。', 'lounge.blocked': '请先暂停或结束本轮，再转为任务。',
        'lounge.promote': '转为任务', 'lounge.review': '确认转为工作任务', 'lounge.target': '频道「{channel}」 · 仅交给组长「{name}」',
        'lounge.scope': '仅将下方文字发到工作模式，生成一张正式任务单。@ 不触发广播，不附带其他对话。组长可能使用工具或委派工作，请核对内容。',
        'lounge.stale': '原消息、组长或轮次已变更，请重新打开确认。', 'lounge.task': '任务内容', 'lounge.confirm': '确认派给组长',
        'lounge.discard': '放弃修改后的任务内容？', 'lounge.promoted': '已转为工作任务', 'lounge.view': '查看工作任务',
        'lounge.nominate': '指定「{name}」发言', 'lounge.nowork': '研讨与闲聊只支持文字，附件请在工作模式添加。',
        'lounge.long': '超过 {max} 字，请先精简。', 'lounge.context': '本轮会带上同模式近期记录', 'lounge.onlySummary': '最后一次由组长总结',
        'follow.thread': '继续讨论', 'follow.revise': '变更原单', 'follow.post': '发到频道', 'follow.save': '下达变更',
        'quote.title': '引用回复', 'quote.new': '新建任务', 'quote.send': '发送新任务', 'quote.source': '跳到引用原文',
        'md.copyText': '复制正文', 'md.copyRaw': '复制 Markdown', 'md.copyCode': '复制代码', 'md.code': '代码',
        'md.done': '已复制到剪贴板', 'md.manual': '自动复制不可用，请手动复制下方已选中的内容。', 'md.close': '关闭',
        'md.expand': '展开全文', 'md.collapse': '收起全文', 'md.open': '在右侧栏打开：{url}',
        'quote.context': '仅引用公开文字（最多 1200 字），不转发附件。引用里的 @ 不参与派工。',
        'quote.input': '回复内容', 'quote.task': '关联原任务', 'quote.pick': '请选择要讨论的任务', 'quote.files': '附件消息',
        'quote.closed': '没有可继续讨论的原任务。发送将新建任务。', 'quote.stale': '任务状态已变化，请重新选择。不会自动转为新任务。',
        'quote.broadcast': '全员投递已开启 · 将分别给 {count} 人创建任务', 'quote.question': '引用不等于答复提问。要让原任务继续，请在任务卡作答。',
        'quote.threadDone': '已发送原单讨论', 'quote.newDone': '已创建引用任务', 'quote.lost': '原文已不可用，请重新选择消息。',
        'quote.discard': '放弃尚未发送的引用回复？', 'quote.type': '回复方式',
        'follow.public': '频道公开 · 只与组长讨论此单，不改要求、不新建任务',
        'follow.target': '原单 v{version} · {name} · 变更在任务详情可见，不会撤销已执行的操作',
        'follow.threadLabel': '原单讨论', 'follow.append': '补充要求', 'follow.replace': '修改要求（替换）', 'follow.priority': '待办优先级',
        'follow.high': '优先', 'follow.normal': '普通', 'follow.low': '稍后', 'follow.history': '原始要求及变更记录',
        'follow.saved': '变更已保存', 'follow.received': '成员已收到', 'follow.confirmed': '成员已确认', 'follow.pause': '组长暂停',
        'follow.resume': '组长恢复', 'follow.cancel': '组长取消', 'follow.keep': '保持暂停', 'follow.unsent': '未进入收件箱',
        'follow.fresh': '独立新需求请使用下方频道输入框。', 'follow.close': '关闭编辑', 'follow.changed': '原单已更新，请核对新版本后重新编辑。',
        'dm.title': '私聊补充指令 · 仅发给{member}',
        'dm.hint': '运行时插话，空闲时普通私聊。不发到频道；同一会话的模型能看到内容。',
        'dm.send': '发送私聊', 'dm.pending': '发送中…', 'dm.steer': '已提交插话给{member}', 'dm.queue': '已提交私聊给{member}',
        'dm.fail': '未能确认发送，请先核对成员会话', 'dm.changed': '未发送，请重新确认收件成员',
        'load.name': '成员负载', 'load.idle': '空闲', 'load.busy': '忙碌', 'load.unknown': '未知',
        'overview.title': '成员概览', 'overview.heading': '成员概览 · {channel}（{count}）', 'overview.configure': '成员设置',
        'overview.hint': '配置来自频道记录，直连成员以原会话为准。任务数不含仅用于组织任务树的节点。',
        'overview.loading': '正在读取成员负载…', 'overview.unavailable': '暂时无法读取实时负载，以下上下文用量取自频道记录。', 'overview.empty': '本频道还没有在组成员。',
        'overview.queued': '排队', 'overview.delivering': '执行', 'overview.waiting': '待答复', 'overview.paused': '暂停',
        'overview.modelRole': '临时模型', 'overview.inherited': '{value}（继承）', 'overview.copied': '副本',
        'load.tasks': '{state} · 执行 {running} · 排队 {queued} · 余量 {left}', 'load.last': '最近交付：{time}',
        'watch.label': '已停未交付', 'watch.action': '检查并恢复', 'watch.note': '请先核对已有产出，恢复后由原成员继续，外部操作可能重复。',
        'watch.reason': '第 {turn} 轮已结束（{reason}），未收到频道结果。', 'watch.resume': '已核对，请继续原任务，不要重复已有操作。',
        'current.title': '回到频道「{channel}」· {status} · {goal}', 'current.children': '等待子任务', 'current.dependency': '等待前置任务',
        'avatar.usage': '上下文 {used} / {window} · {pct}%',
        'avatar.usageUnknown': '上下文用量未知',
        'roster.edit': '头像与排序', 'roster.local': '仅保存在本机浏览器，不上传。排序不会更换组长或改变派工。',
        'quick.hint': '右键或 Shift+F10 快捷操作', 'quick.mention': '点名 @{name}', 'quick.chat': '打开单聊',
        'quick.model': '模型与权限', 'quick.bio': '编辑个人介绍', 'quick.changed': '成员或频道状态已改变，请重新打开菜单。',
        'quick.broadcast': '草稿包含全员投递，请先关闭全员投递或移除全员点名。',
        'quick.conflict': '无法准确点名，请核对成员名及草稿开头的 @。原文未改动。',
        'roster.drag': '拖动排序，或按 Alt + ↑ / ↓ 移动', 'roster.up': '上移', 'roster.down': '下移',
        'roster.moved': '「{name}」已移至第 {position} 位', 'roster.position': '第 {position} / {count} 位',
        'roster.glyph': '单字或表情', 'roster.invalid': '请输入一个可见字符或表情，也可留空用首字。',
        'roster.color': '头像颜色', 'roster.auto': '默认色', 'roster.colors': '红、橙、金、绿、青、蓝、紫、粉',
        'roster.photo': '选择图片', 'roster.photoHint': 'JPG、PNG、WebP，最多 2 MB，自动居中裁切。',
        'roster.photoError': '无法读取图片，请检查图片格式和大小。', 'roster.clearPhoto': '移除图片',
        'roster.apply': '保存头像', 'roster.reset': '恢复默认头像', 'roster.saved': '头像已更新', 'roster.pending': '移动前请先保存或恢复头像。',
        'roster.volatile': '浏览器未能保存，本次调整仅在当前窗口生效。', 'roster.clearFailed': '未能清除浏览器中保存的成员外观。',
        'panel.label': '频道',
        'composer.hint': 'Enter 发送 · Shift 或 Ctrl+Enter 换行',
        'route.leader': '默认交给组长 · {names}', 'route.direct': '将交给 {names}',
        'route.plan': '先分工 · {names}（{count} 人）', 'route.parallel': '分别投递 · {names}（{count} 人）',
        'route.broadcast': '本条将逐人投递给全体 {count} 人', 'route.more': '{names} 等',
        'route.unknown': '点名未匹配，请从成员列表选择', 'route.missing': '未找到可接单的组长，请检查频道设置',
        'route.list': '查看完整名单', 'route.inline': '正文提及不会派工，点名请放在开头',
        'receipt.newest': '默认显示最新一条任务（按最近活动排序）',
        'cancel.reason': '取消原因（可留空）',
        'cancel.send': '取消任务',
        'cancel.note': '服务器按同一次操作记录取消，并自动告知组长，不会新建组长的任务。',
        'cancel.byUser': '用户取消',
        'cancel.resume': '恢复任务',
        'cancel.resumed': '已按你的指示恢复任务。',
        'answer.title': '点选答复',
        'answer.free': '自行输入',
        'answer.submit': '提交答复',
        'answer.retry': '重试答复',
        'answer.placeholder': '回答成员的问题…',
        'answer.hint': 'Enter 换行 · 点「提交答复」发送',
        'discussion.expand': '展开讨论原文',
        'discussion.collapse': '收起讨论原文',
        'discussion.title': '双人讨论 · {topic}',
        'discussion.turn': '第 {number} 棒 · {member} · {status}',
        'discussion.loading': '正在读取讨论正文…',
        'discussion.turnFail': '第 {number} 棒正文读取失败：{error}',
        'discussion.turnRetry': '重试读取',
        'source.workspace': '工作区',
        'source.more': '更多会话',
        'source.memberOf': '成员会话（{channel}）',
        'source.running': '正在运行',
        'source.filter': '自行输入会话名筛选',
        'source.none': '没有匹配当前筛选的会话',
        'source.clear': '清除筛选',
        'guide.title': '如何选择角色或添加方式？',
        'guide.start': '第一次建组？没有要沿用的对话，就选「标准助手」。如果想指定某个模型（如本地模型），选「按模型临时添加」。',
        'guide.axes': '角色决定助手怎样使用工具；执行模型决定由哪个模型回答；权限等级决定哪些操作被允许。组长另行指定：上述选择都不会自动提权，也不决定谁能接单。',
        'guide.new': '从空白会话开始：选角色，或自己选模型',
        'guide.history': '从已有对话开始：继续原会话，或复制一份',
        'guide.example': '例如：',
        'guide.tempLabel': '按模型临时添加',
        'guide.temp': '新建一个没有对话历史的频道成员。请在「执行模型」里自己挑选模型；工具沿用频道临时成员的配置，不需要预先建立角色。',
        'guide.tempEx': '想让本地部署的模型审稿：选这一项，再选本地模型；若不希望它改文件，将权限设为仅可查看。',
        'guide.link': '让原会话本人加入，不创建副本。它保留历史、模型和权限，新的频道任务也会进入同一个会话。仅可选本工作区内聊过、未归档、空闲且未被其他频道占用的普通会话。',
        'guide.linkEx': '已和一个助手讨论过预算，现在请它在频道继续核对数字。填的是频道称呼，不会改原会话标题；移出成员也不会删除原会话。',
        'guide.fork': '把来源会话当前已保存的历史复制到一个新的成员会话中。副本可以借用已有背景；从建组起，原会话和副本的后续对话互不回写。',
        'guide.forkEx': '已有一套产品方案，想让组员在同一背景下另做备选，不打扰原讨论。分开的是会话记录，不是工作区文件的备份。',
        'guide.standard': '新建通用助手，可直接搜索、读取和编辑文件，也可通过终端运行命令。不需要特殊工作方式时，选它即可。',
        'guide.standardEx': '让它找到插件的建组代码、修改一处界面文字，再跑一次检查。能否写入仍取决于权限。',
        'guide.ptc': '新建擅长批量操作的助手。它用一段程序循环、筛选或组合已有工具，而不是逐次向模型返回每个中间结果。不是换了更强的模型。',
        'guide.ptcEx': '检查 50 个插件的版本，只汇总不一致的条目。只改一句文案，用标准助手就够了。',
        'guide.minimal': '新建以终端为主的助手。它用命令代替许多专用文件工具，终端会记住上一次所在的目录和变量。「精简」不等于「只读」。',
        'guide.minimalEx': '在同一终端切换目录、设置变量、连续执行构建命令。若只想限制修改，请调权限，不必换成精简助手。',
        'guide.cordis': '新建面向 DSH 本身的开发助手。除了改代码，还能查询宿主实际提供的接口和界面插槽，适合开发或排查 DSH 插件。',
        'guide.cordisEx': '检查插件按钮为什么没有挂到侧栏。开发与 DSH 无关的普通项目，选标准助手即可。',
        'guide.group-member': '按频道插件预设新建一位组员。它带频道身份提示，默认工具配置与标准助手相近。选这项会沿用默认模型；若要现在点名某个模型，选「按模型临时添加」。',
        'guide.group-memberEx': '给新成员取名「校对」，让它领取校对任务并回报结果。这里列出的其他角色加入频道后同样可以接单。',
        'guide.custom': '按这个自定义角色新建会话。具体工具和工作方式由角色配置决定，角色名称本身不代表更高权限。',
        'preset.standard': '标准助手',
        'preset.ptc': '程序化工具调用',
        'preset.minimal': '精简助手',
        'preset.cordis': '插件开发助手',
        'draft.link': '选择已有会话成为成员',
        'draft.fork': '分叉已有会话成为成员',
        'draft.nameLabel': '成员名称',
        'draft.aliasLabel': '频道称呼',
        'draft.roleLabel': '角色或添加方式',
        'draft.linkLabel': '要加入的会话',
        'draft.forkLabel': '要分叉的会话',
        'draft.source': '选择来源会话',
        'draft.noSource': '没有可选的来源会话',
        'draft.loadingSources': '正在读取来源会话…',
        'draft.previousSource': '上次选择：{name}（请重新选择或重试原请求）',
        'draft.forkHint': '按当前已保存的历史创建独立副本，原会话不受影响。',
        'draft.invalidSource': '成员 {number}：请重新选择一个符合条件的来源会话。',
        'draft.duplicate': '同一个来源会话在本次建组中只能选择一次。',
        'create.title': '新建小组频道', 'create.channel': '频道名', 'create.example': '例如：产品评审',
        'create.workspace': '频道保存位置', 'create.chooseWorkspace': '选择工作区', 'create.addWorkspace': '＋ 添加工作区…',
        'create.info': '频道信息', 'create.members': '小组成员', 'create.lead': '组长', 'create.member': '成员',
        'create.add': '＋ 添加成员', 'create.remove': '删除成员', 'create.makeLead': '将该成员设为组长',
        'create.advanced': '高级设置', 'create.advancedHint': '频道说明、需求处理、推理等级与权限',
        'create.instructions': '频道说明（所有成员遵守，可留空）', 'create.written': '已填频道说明',
        'create.placeholder': '背景、边界、输出格式或协作约定', 'create.mode': '需求不明确时',
        'create.ask': '在频道向我确认', 'create.auto': '自动处理', 'create.autoHint': '成员自行判断或交给组长',
        'create.commit': '确认并进入频道', 'create.busy': '正在创建…', 'create.retry': '重试创建频道',
        'create.pending': '频道会话已创建；如果创建失败，再次确认会沿用同一频道标识。',
        'create.needName': '请填写频道名。', 'create.needWorkspace': '请选择一个仍然可用的工作区。',
        'create.needMember': '请填写第 {number} 位成员的名称。', 'create.duplicateName': '成员名称「{name}」重复，请换一个名称。',
        'create.needModel': '请为「{name}」选择角色或临时模型。', 'create.noModel': '暂无可用模型，请切换角色或先配置模型。',
        'create.link': '使用原会话，后续任务也会进入这段对话。', 'create.loading': '正在读取角色和模型目录…',
        'create.catalogError': '角色或模型目录读取失败：{error}', 'create.workspaceError': '工作区列表读取失败',
        'create.permissionError': '权限选项读取失败：{error}', 'create.model': '选择临时模型', 'create.defaultEffort': '跟随模型默认',
        'source.mode': '添加方式',
        'source.new': '新建成员', 'source.create': '创建并加入', 'source.role': '助手角色',
        'source.replace': '替换成员', 'source.replaceTitle': '替换「{name}」', 'source.replaceLead': '替换组长「{name}」',
        'source.replaceHint': '新成员就绪后原成员才会移出，原单聊和历史保留。不会继承个人介绍，也不会转移未完成的工作。',
        'source.replaceLeadHint': '新成员将接任组长。请先结束频道内全部任务。',
        'source.replaceBusy': '请先等待原成员空闲，处理其未结束的任务、讨论和交接。',
        'source.replaceChanged': '原成员已变更，请关闭后重新选择要替换的成员。',
        'source.vacancy': '「{name}」的会话已删除，已移出在组名单。', 'source.fill': '替换补位', 'source.dismiss': '无需补位',
        'source.dismissConfirm': '不再为「{name}」保留补位入口？历史和原任务仍会保留。',
        'source.missingLead': '组长空缺，请在上方指定组长或替换已删除的组长。', 'source.chooseLead': '请选择组长',
        'source.directOnly': '组长空缺：可在消息开头点名在组成员，或先指定组长。', 'source.paused': '会话已删除 · 暂停',
        'source.fillHint': '原会话已删除，不恢复私聊。频道历史保留，新成员不继承原任务；请在任务卡移交可移交的任务，或取消后重新派发。',
        'source.fillLead': '新成员将接任空缺的组长。', 'source.fillMember': '新成员以普通成员加入，现任组长不变。',
        'source.filled': '「{name}」已补位', 'source.gone': '会话已删除 · 仅保留历史', 'source.closedQuestion': '提问已因成员会话删除关闭',
        'source.replaceConfirm': '确认替换', 'source.back': '返回成员列表',
        'source.replaceName': '成员名称（可沿用原名）', 'source.tooLong': '新名称不能超过 64 个字符，或保留原名。',
        'source.newHint': '在本频道工作区创建独立会话，不复制旧对话。要自选模型，请在「助手角色」中选择「按模型临时添加」。',
        'source.nameRequired': '请填写成员名称。', 'source.modelRequired': '请选择执行模型。',
        'source.replaceSame': '已替换「{name}」的成员会话，沿用原名。',
        'source.forkNow': '按当前已保存的对话立即创建独立副本，原会话不受影响。',
        'source.replaceDone': '已将「{old}」替换为「{name}」', 'source.added': '已添加「{name}」',
        'source.syncPending': '成员名单已保存，但会话同步失败。请重启 DSH 后检查「{name}」，不要重复添加。',
        'source.linkedDone': '原会话「{name}」已加入频道。', 'source.copyQueued': '已提交复制请求，可在下方查看进度。',
        'source.copy': '创建副本',
        'source.copyHint': '在本频道工作区建立独立副本，继承来源会话历史、角色和模型；来源会话不受影响。',
        'source.direct': '直接加入',
        'source.directAction': '将原会话加入频道',
        'source.directHint': '使用原会话接收频道任务，不创建副本。频道任务和单聊共用同一份上下文；频道称呼不会更改原会话标题。',
        'source.directLimits': '只能选择本工作区未归档、已有对话、空闲且没有待处理输入的普通会话。已被频道占用的会话不能直接加入。',
        'source.directEmpty': '本工作区没有符合条件的会话。也可以选择「创建副本」。',
        'source.directName': '频道称呼（可留空以沿用会话标题）',
        'member.directSettings': '直接加入的原会话：角色、模型和权限沿用原会话，请在原会话中调整执行设置。',
        'member.model': '执行模型',
        'member.effort': '推理等级',
        'member.permission': '权限等级',
        'member.permissionInherit': '跟随默认权限：{name}',
        'member.permissionStale': '{value}（不在当前权限目录）',
        'permission.readOnly': '仅可查看',
        'permission.workspaceWrite': '工作区内修改',
        'permission.fullAccess': '完全权限',
        'permission.auto': '自动审查',
        'sidebar.toggle': '展开或收起右侧栏',
        'sidebar.label': '侧边栏',
        'navigation.collapse': '收起频道与成员',
        'navigation.expand': '展开频道与成员',
        'file.reference': '引用文件',
        'file.pickerTitle': '选择工作区文件',
        'file.pickerHint': '搜索文件名或路径；点击文件夹继续进入。',
        'file.search': '搜索工作区文件…',
        'file.loading': '正在搜索文件…',
        'file.empty': '没有匹配的文件',
        'file.up': '上一级',
        'file.done': '完成',
        'file.remove': '移除引用',
        'file.added': '已引用 {count} 个文件',
        'file.checking': '正在校验文件…',
        'file.missing': '文件已失效，请移除后重试',
        'file.unavailable': '无法读取工作区文件：{error}',
        'file.open': '打开文件预览',
        'file.panelPreview': '频道内预览',
        'file.openFailed': '无法打开文件：{error}',
        'file.path': '工作区路径：{path}',
        'file.stale': '引用已失效',
        'file.directory': '文件夹',
        'file.invalidSend': '请先移除失效的文件引用再发送',
        'file.max': '每条消息最多添加 24 个附件和文件引用',
        'file.upload': '添加附件',
        'file.drag': '可将文件拖入频道，松开后添加到输入框，不会自动发送。',
        'file.release': '松开以添加到「{channel}」', 'file.dropHint': '仅添加附件，不自动发送 · 最多 12 个文件',
        'file.folder': '不能拖入文件夹。请单独选择文件，本次未添加任何附件。',
        'file.dropFailed': '无法读取拖入的文件。本次未添加，请用「添加附件」重试。',
        'file.dropChanged': '频道或输入状态已改变。请确认当前频道后重新拖入文件。',
        'file.uploadMax': '每条消息最多上传 12 个附件',
        'file.uploadSize': '单个附件最大 20 MiB，上传附件合计最多 50 MiB',
        'file.uploading': '正在上传…',
        'file.uploadFailed': '上传失败',
        'file.removeUpload': '移除附件',
        'file.uploadPending': '请等待附件上传完成，或移除上传失败的附件',
        'file.validating': '正在校验引用文件…',
        'file.noSession': '当前频道没有可用于预览的会话',
        'member.roleModel': '跟随角色',
        'activity.name': '成员动态',
        'activity.count': '{count} 位成员有动态',
        'activity.empty': '暂无执行中的任务',
        'activity.claiming': '正在领取任务',
        'activity.thinking': '正在思考',
        'activity.tool': '正在调用 {name}',
        'activity.approval': '等待审批',
        'activity.processing': '正在处理',
        'activity.suspected': '长时间思考',
        'task.pause': '暂停任务',
        'task.resend': '重发任务',
        'task.manuallyPaused': '已暂停',
        'task.stopping': '等待原会话结束',
        'broadcast.enabled': '全员投递已开启',
        'broadcast.scope': '后续消息将逐人投递给全体 {count} 人，直到关闭。',
        'broadcast.turnOff': '关闭全员投递',
        'activity.writing': '正在写入文件',
        'activity.writingFile': '正在写入 {file}',
        'activity.discussing': '正在与 {members} 讨论',
        'activity.discussion': '正在讨论',
        'activity.planning': '正在讨论分工',
        'activity.close': '关闭成员动态',
        'activity.live': '实时成员动态',
        'activity.idle': '空闲',
        'activity.idleShort': '暂无动态',
        'activity.collapse': '收起成员动态',
        'activity.expand': '展开成员动态',
        'member.roleEffort': '由角色决定',
        'member.effortDefault': '跟随模型默认',
        'member.permissionDefault': '跟随默认权限',
        'member.save': '保存执行选项',
        'member.clearModel': '清除模型选择',
        'member.restoreEffort': '恢复默认推理',
        'member.restorePermission': '恢复默认权限',
        'bulk.title': '批量配置成员', 'bulk.caption': '模型、推理等级与权限', 'bulk.all': '全选可用成员', 'bulk.clear': '清空选择',
        'bulk.count': '已选 {count} 人 · 可选 {max} 人', 'bulk.legacy': '旧频道不支持批量配置。', 'bulk.linked': '直连会话',
        'bulk.preparing': '未就绪', 'bulk.pending': '待生效', 'bulk.error': '应用失败', 'bulk.dirty': '请先保存单人草稿',
        'bulk.help': '只修改选中的在组成员。直连成员请在原会话设置；待生效或应用失败的成员请先在成员列表处理。',
        'bulk.keep': '不修改', 'bulk.reset': '恢复继承', 'bulk.resetEffort': '恢复默认推理', 'bulk.inherit': '继承', 'bulk.unknown': '未知',
        'bulk.effortHelp': '只列出所选成员目标模型共同支持的推理等级。切换模型时如未指定推理等级，将恢复继承或使用新模型默认值。',
        'bulk.select': '请选择要配置的成员。', 'bulk.fields': '请至少选择一项修改。', 'bulk.same': '所选成员的配置与目标一致。',
        'bulk.stale': '成员或配置已变化，请核对选择并重新预览。', 'bulk.unavailable': '部分选择已不可用，请重新选择或清空。',
        'bulk.invalid': '所选值已失效或不受所有目标模型支持，请重新选择。', 'bulk.noDefault': '部分成员缺少所需的继承配置，请选择具体值或缩小范围。',
        'bulk.preview': '预览变更', 'bulk.review': '核对变更 · {count} 人', 'bulk.edit': '返回修改', 'bulk.commit': '确认保存 {count} 人的配置',
        'bulk.warning': '修改或恢复权限可能扩大文件写入、命令执行等访问范围。我已核对每位成员的目标权限。',
        'bulk.saved': '已保存 {count} 人的配置，下一轮开始前应用。', 'bulk.syncError': '配置已保存，但部分成员未能应用。请检查成员列表，不要重复提交整批。',
        'bulk.retry': '重新提交本次变更', 'bulk.changed': '仅更新 {count} 人。未列出的项目不修改。', 'bulk.noChange': '配置不变，跳过',
        'member.current': '当前',
        'member.pending': '待生效（下一轮）',
        'member.applied': '下一轮开始前应用',
        'task.runningFor': '已运行 {duration}',
        'task.waitingFor': '等待/空闲 {duration}',
        'task.executedFor': '已执行 {duration}',
        'task.totalFor': '总时长 {duration}',
        'task.notStarted': '尚未开始执行',
        'task.timingUnknown': '旧记录未保存执行耗时',
        'task.noTiming': '时间未记录',
        'task.blockedBy': '阻塞于 {count} 个未完成子任务',
        'task.blockedDiscussion': '讨论进行中：第 {turn}/5 棒 · {member} · {status}',
        'task.blockedWaiting': '仍在等待子任务完成',
        'task.blockedReason': '原因：{reason}',
        'task.openChild': '展开子任务',
        'task.jumpChild': '跳回子任务来源',
        'task.canSummarize': '可以提交汇总',
        'task.cannotSummarize': '暂不可汇总',
        'task.summaryChildren': '还有 {count} 个子任务未完成',
        'task.summaryDiscussion': '双人讨论仍在进行',
        'task.summaryWaiting': '仍在等待子任务',
        'task.handoffs': '移交链（{count}）',
        'task.handoffReason': '原因：{reason}',
        'task.handoffProgress': '进展：{progress}',
        'task.handoffAt': '时间：{time}',
        'task.reference': '关联任务',
        'task.referenceStatus': '状态：{status}',
        'task.referenceMember': '执行成员：{member}',
        'task.referenceInstruction': '交办：{instruction}',
        'task.openReference': '展开任务',
        'task.jumpReference': '跳回来源消息',
        'duration.seconds': '{seconds} 秒',
        'duration.minutes': '{minutes} 分 {seconds} 秒',
        'duration.hours': '{hours} 小时 {minutes} 分',
        'task.transfer': '移交',
        'task.transferSend': '移交给所选成员',
        'task.transferReason': '移交原因（可留空）',
        'task.openSession': '打开执行成员会话',
        'task.cancelled': '取消',
        'task.retry': '重试',
        'settings.title': '频道「{channel}」设置与成员',
        'read.unread': '{count} 条未读消息', 'read.waiting': '待答复 {count}', 'read.active': '进行中 {count}',
        'reminder.done': '任务完成', 'reminder.reply': '待答复', 'reminder.approval': '待审批', 'reminder.question': '会话提问', 'reminder.plan-review': '待确认计划',
        'reminder.task': '查看任务', 'reminder.session': '前往成员会话处理', 'reminder.hide': '关闭此提醒，不改变任务状态',
        'reminder.more': '另有 {count} 条', 'reminder.less': '收起', 'reminder.stale': '该提醒已失效，请查看当前任务状态。',
        'read.latest': '返回最新消息 ↓', 'read.new': '有 {count} 条新消息 ↓',
        'nav.pin': '置顶频道', 'nav.unpin': '取消置顶', 'nav.pinned': '已置顶',
        'nav.up': '上移频道', 'nav.down': '下移频道', 'nav.current': '当前频道：{name}',
        'nav.workspace': '工作区', 'nav.count': '{count} 个频道', 'nav.list': '频道列表',
        'nav.drag': '拖动调整组内顺序，或点 ⋯ 上移、下移', 'nav.changed': '频道列表已变化，请重试。',
        'nav.local': '浏览器无法保存，调整仅在本窗口生效。',
        'channel.more': '更多操作：{channel}', 'channel.rename': '重命名频道', 'channel.name': '新频道名',
        'diag.title': '脱敏诊断', 'diag.preview': '预览与导出',
        'start.title': '小组已就绪', 'start.note': '可以直接发消息，也可以先完善以下设置。',
        'start.ready': '在下方输入需求，发送前可以查看投递对象。', 'start.preparing': '正在准备小组成员…',
        'start.rules': '填写频道说明', 'start.rulesHint': '说明共同目标和协作约定',
        'start.bio': '填写个人介绍', 'start.bioHint': '为「{name}」补充分工和专长',
        'start.model': '选择执行模型', 'start.modelHint': '「{name}」可继续跟随角色默认值',
        'start.modelError': '检查执行模型', 'start.retryHint': '「{name}」的执行选项未生效',
        'start.count': '另有 {count} 人', 'start.saved': '已保存频道说明',
        'diag.note': '仅下方预览和导出内容已脱敏，请勿分享整页截图。快照只汇总已加载的状态和数量，不含名称、标识符、路径、模型配置、消息正文或原始报错。不会自动上传。',
        'diag.summary': '在组 {members} 人 · 未结束 {open} 项 · 等待答复 {waiting} 项 · 暂停 {paused} 项',
        'diag.cached': '频道读取有异常，以下统计可能来自缓存。', 'diag.missing': '未找到频道记录，无法统计成员和任务。',
        'diag.unreadable': '暂时无法读取频道，未导出成员和任务统计。', 'diag.list': '频道列表读取异常，未选择具体频道。',
        'diag.refresh': '更新快照', 'diag.copy': '复制诊断', 'diag.save': '导出 JSON', 'diag.copied': '已复制预览内容',
        'diag.manual': '无法自动复制，请在预览框内全选并复制。', 'diag.updated': '已按当前界面更新快照',
        'diag.saved': '已请求下载，若未保存请使用复制。', 'diag.saveFailed': '无法下载，请复制预览内容。',
        'channel.save': '保存', 'channel.cancel': '取消', 'channel.settings': '设置与成员', 'channel.add': '添加成员',
        'channel.renamed': '频道已改名为「{channel}」', 'channel.pending': '频道已改名，侧栏标题将在重启后重试同步。',
        'settings.removeChannel': '解散小组（移除频道）',
        'settings.removeConfirm': '解散小组「{channel}」？\n工作区：{workspace}\n\n频道将从列表移除，频道入口会归档。成员会话仍可单聊，频道记录和附件保留在工作区。\n\n插件内无法撤销此操作。',
        'settings.removed': '已解散小组「{channel}」',
        'settings.removeBlocked': '请先完成或取消未结束的任务，再移除频道。',
        'settings.removeForks': '请先完成或取消待处理的成员分叉。',
        'appearance.label': '频道外观',
        'appearance.conversation': '对话',
        'appearance.conversationDescription': '用聊天气泡显示消息。',
        'appearance.layout': '消息布局',
        'appearance.palette': '配色',
        'appearance.focus': '专注',
        'appearance.focusDescription': '用记录流显示消息，可切到独立的任务页。',
        'taskPosition.label': '任务栏位置',
        'taskPosition.auto': '跟随布局',
        'taskPosition.left': '左侧',
        'taskPosition.right': '右侧',
        'taskPosition.top': '消息上方',
        'taskPosition.composer': '紧贴输入框上方',
        'taskPosition.hint': '窄窗时，左右任务栏自动移到消息上方。专注布局选「跟随布局」时，任务只在任务页显示。',
        'appearance.blue': '经典蓝',
        'appearance.sage': '松绿',
        'appearance.graphite': '石墨灰',
        'appearance.amber': '暖琥珀',
        'appearance.violet': '暮紫',
        'focus.label': '专注视图',
        'focus.messages': '消息',
        'focus.tasks': '任务',
        'appearance.colorsAndBackground': '配色与底图',
        'background.label': '底图',
        'background.default': '跟随布局和配色',
        'background.custom': '使用自选静态图片',
        'background.choose': '选择图片',
        'background.reset': '恢复默认底图',
        'background.hint': 'JPG、PNG、WebP，原图不超过 10 MB。仅保存在此浏览器。',
        'background.saving': '正在处理底图…',
        'background.type': '请选择 JPG、PNG 或 WebP 图片。',
        'background.size': '图片超过 10 MB。',
        'background.decode': '无法读取这张图片，请换一张。',
        'background.storage': '底图未保存，请检查浏览器的存储权限或剩余空间。',
        'composer.settings': '输入框',
        'composer.lockHeight': '锁定输入框高度',
        'composer.lockHint': '锁定后固定显示两行，长文本可在框内滚动。',
        'composer.keep': '重启后保留本频道文字草稿',
        'composer.privacy': '默认仅在当前窗口保留。开启后，未发送文字会以明文保存在本机浏览器中，同一地址可恢复。请勿输入敏感信息。附件、文件引用和私聊不保存。关闭会删除本地副本，保留当前文字。',
        'composer.unavailable': '本机草稿存储不可用，文字仅保留在当前窗口。',
        'composer.saveFailed': '本机保存失败，已停止写入。文字仍保留在当前窗口。',
        'composer.cleanup': '无法清除本机草稿，可能仍有明文副本。请检查浏览器站点存储。',
        'composer.changed': '其他窗口更改了本机草稿，当前窗口已暂停写入。',
        'composer.retryClear': '重试清除本机副本',
        'appearance.local': '选择后立即生效，仅影响此浏览器中的当前频道。',
        'history.title': '频道「{channel}」的任务历史',
        'history.tasks': '任务历史', 'history.results': '成果', 'history.resultsTitle': '频道「{channel}」的成果',
        'history.owner': '成员', 'history.everyone': '全部成员', 'history.allTime': '全部时间', 'history.today': '今天',
        'history.week': '近 7 天', 'history.month': '近 30 天', 'history.activity': '最近活动', 'history.published': '交付时间',
        'history.status': '完成状态', 'history.anyStatus': '全部状态', 'history.done': '已完成', 'history.delegated': '已转交', 'history.cancelled': '已取消',
        'history.format': '交付类型', 'history.anyFormat': '全部成果', 'history.withFiles': '含交付文件', 'history.textOnly': '仅文字',
        'history.match': '符合筛选', 'history.matches': '匹配 {count} 项任务 · 保留父任务以显示层级', 'history.total': '已结束任务 {count}',
        'history.summary': '{count} 条公开交付 · {files} 个文件', 'history.empty': '还没有已结束的任务。',
        'history.noResults': '还没有公开交付。成员提交到频道的结论和文件会显示在这里。',
        'history.noMatch': '没有匹配的记录，请调整筛选条件或清空筛选。', 'history.jump': '定位原文', 'history.task': '查看来源任务',
        'history.full': '展开完整结论', 'history.noText': '仅交付文件', 'history.old': '旧交办记录 {count}', 'history.jumpOld': '在频道正文显示这条交办',
        'history.previous': '上一页', 'history.next': '下一页', 'history.page': '第 {number} / {pages} 页',
        'search.title': '搜索频道消息', 'search.keyword': '搜索公开消息正文…', 'search.author': '作者', 'search.type': '消息类型',
        'search.allAuthors': '全部作者', 'search.allKinds': '全部类型', 'search.clear': '清空', 'search.close': '关闭',
        'search.message': '消息', 'search.assignment': '交办', 'search.result': '公开结果', 'search.question': '提问',
        'search.answer': '答复', 'search.thread': '讨论', 'search.transfer': '任务移交', 'search.user': '你', 'search.member': '成员',
        'search.removed': '已移出', 'search.files': '仅附件', 'search.none': '没有匹配的公开消息，试试其他关键词或清空筛选。',
        'search.count': '共 {total} 条 · 最新在前 · 点击定位原文', 'search.more': '加载更多（还有 {count} 条）',
      },
      en: {
        'lounge.modes': 'Channel mode', 'lounge.work': 'Work', 'lounge.seminar': 'Seminar', 'lounge.chat': 'Chat',
        'lounge.workHint': 'Assign, track and deliver work', 'lounge.seminarHint': 'Discuss in turns, with the lead summarizing last', 'lounge.chatHint': 'Free conversation without tasks',
        'lounge.active': '{mode} running', 'lounge.pausedTab': '{mode} paused', 'lounge.switch': 'Changing modes pauses this round first',
        'lounge.running': 'Running', 'lounge.paused': 'Paused', 'lounge.done': 'Round complete', 'lounge.ended': 'Ended',
        'lounge.calls': '{used}/{limit} calls', 'lounge.skip': '{count} skipped', 'lounge.tokens': '{count} tokens used', 'lounge.unknown': 'Token usage unknown',
        'lounge.speaking': '{name} is speaking…', 'lounge.speaker': 'Speaker', 'lounge.first': 'First', 'lounge.next': 'Next', 'lounge.auto': 'Lead first',
        'lounge.onSend': 'After interjection', 'lounge.scheduled': 'As scheduled', 'lounge.partial': '{count} tokens reported (partial)',
        'lounge.recheck': 'Round changed. Your draft was kept. Review it and click the send button.', 'lounge.reconfirm': 'The round changed. Send in its current state? This may start a new round and incur charges.',
        'lounge.pause': 'Pause', 'lounge.resume': 'Resume', 'lounge.end': 'End round', 'lounge.summarize': 'Ask lead to summarize', 'lounge.summary': 'Lead summary',
        'lounge.new': 'New round', 'lounge.start': 'Start {mode}', 'lounge.interject': 'Interject', 'lounge.append': 'Add a note', 'lounge.limit': 'Call limit',
        'lounge.chatIntro': 'What’s on your mind?', 'lounge.chatPrompt': 'Members can respond or pass. Choose the first speaker, interject or pause whenever you need.',
        'lounge.seminarIntro': 'What should the group discuss?', 'lounge.seminarPrompt': 'Members exchange ideas and the lead summarizes on the last call. A one-call seminar only produces a summary.',
        'lounge.newText': 'Enter a topic for {mode}…', 'lounge.moreText': 'Add a thought or redirect the conversation…', 'lounge.fresh': 'Fresh topic, skip prior context',
        'lounge.freshHint': 'Restart the context here while keeping prior messages visible.', 'lounge.privacy': 'Text only · No tasks or tools · Model calls may incur charges',
        'lounge.detail': 'Each mode retains its last 200 messages. The speaker’s model receives recent messages in this mode (up to 16 messages / 8,000 characters), roster names and the speaker’s introduction. No files, private chats or work messages. A fresh topic resets subsequent context, not history.',
        'lounge.cost': 'Output limit: 768 tokens per call, 1,024 for a seminar summary. Passes, failures, interruptions and summaries count. Switching modes pauses a round; switching channels can leave it running and incurring charges.',
        'lounge.background': 'Other channels: keeps running · Other modes: pauses', 'lounge.break': 'Interjecting interrupts the speaker. Started calls still count.',
        'lounge.keepPaused': 'Adding a note will not resume this round.', 'lounge.exhausted': 'No calls left. Wait for the round to finish or end it to start another.',
        'lounge.lead': 'Choose a ready, unarchived lead first.', 'lounge.missing': 'The selected speaker is unavailable. Choose again.', 'lounge.sync': 'Submitted. Syncing…',
        'lounge.foreign': 'Another mode is running. Pause or end it first.', 'lounge.blocked': 'Pause or end the round before creating a task.',
        'lounge.promote': 'Make task', 'lounge.review': 'Review work task', 'lounge.target': 'Channel “{channel}” · Lead only: {name}',
        'lounge.scope': 'Only this text becomes a work task. Mentions do not broadcast. Review it carefully: the lead may use tools or delegate work.',
        'lounge.stale': 'The message, lead or round changed. Open the confirmation again.', 'lounge.task': 'Task description', 'lounge.confirm': 'Assign to lead',
        'lounge.discard': 'Discard edits to this task?', 'lounge.promoted': 'Work task created', 'lounge.view': 'View work task',
        'lounge.nominate': 'Choose {name} to speak', 'lounge.nowork': 'Chat and Seminar are text only. Attach files in Work.',
        'lounge.long': 'Over {max} characters. Shorten the text first.', 'lounge.context': 'Includes recent messages from this mode', 'lounge.onlySummary': 'The lead summarizes on the final call',
        'follow.thread': 'Continue discussion', 'follow.revise': 'Update task', 'follow.post': 'Post to channel', 'follow.save': 'Apply update',
        'quote.title': 'Quote and reply', 'quote.new': 'New task', 'quote.send': 'Send new task', 'quote.source': 'Go to quoted message',
        'md.copyText': 'Copy text', 'md.copyRaw': 'Copy Markdown', 'md.copyCode': 'Copy code', 'md.code': 'Code',
        'md.done': 'Copied to clipboard', 'md.manual': 'Clipboard unavailable. Copy the selected text manually.', 'md.close': 'Close',
        'md.expand': 'Show full message', 'md.collapse': 'Collapse message', 'md.open': 'Open in sidebar: {url}',
        'quote.context': 'Only public text (up to 1,200 characters) is quoted. No attachments are forwarded. Quoted mentions do not assign work.',
        'quote.input': 'Reply', 'quote.task': 'Original task', 'quote.pick': 'Select a task to discuss', 'quote.files': 'Attachment message',
        'quote.closed': 'There is no open task to discuss. Sending creates a new task.', 'quote.stale': 'Task changed. Select again. This will not create a new task automatically.',
        'quote.broadcast': 'Broadcast is on · a separate task will go to each of {count} members', 'quote.question': 'To answer the question and resume work, use the task card instead.',
        'quote.threadDone': 'Posted to the original discussion', 'quote.newDone': 'New task created with quote', 'quote.lost': 'Original message unavailable. Select again.',
        'quote.discard': 'Discard your unsent reply?', 'quote.type': 'Reply mode',
        'follow.public': 'Public discussion with the lead. No new task or change to the requirements.',
        'follow.target': 'Task v{version} · {name} · Changes are visible in task details and cannot undo previous actions.',
        'follow.threadLabel': 'Task discussion', 'follow.append': 'Add requirements', 'follow.replace': 'Replace requirements', 'follow.priority': 'Queue priority',
        'follow.high': 'High', 'follow.normal': 'Normal', 'follow.low': 'Low', 'follow.history': 'Original requirements and revisions',
        'follow.saved': 'Change saved', 'follow.received': 'Received', 'follow.confirmed': 'Confirmed', 'follow.pause': 'Lead paused', 'follow.resume': 'Lead resumed',
        'follow.cancel': 'Lead cancelled', 'follow.keep': 'Keep paused', 'follow.unsent': 'Not delivered to inbox',
        'follow.fresh': 'Use the channel composer for new work.', 'follow.close': 'Close editor', 'follow.changed': 'Task changed. Review the new version before editing.',
        'dm.title': 'Private note to {member} only',
        'dm.hint': 'Steer a running turn or send a regular private message. Not posted to the channel; visible to this session’s model.',
        'dm.send': 'Send privately', 'dm.pending': 'Sending…', 'dm.steer': 'Steer submitted to {member}', 'dm.queue': 'Message submitted to {member}',
        'dm.fail': 'Delivery unconfirmed. Check the member chat first.', 'dm.changed': 'Not sent. Check the recipient again.',
        'load.name': 'Member workload', 'load.idle': 'Idle', 'load.busy': 'Busy', 'load.unknown': 'Unknown',
        'overview.title': 'Overview', 'overview.heading': 'Member overview · {channel} ({count})', 'overview.configure': 'Member settings',
        'overview.hint': 'Settings come from channel records. Linked sessions use their original settings. Task totals exclude grouping nodes.',
        'overview.loading': 'Loading member workload…', 'overview.unavailable': 'Live load unavailable. Context usage is from the channel record.', 'overview.empty': 'No active members in this channel.',
        'overview.queued': 'Queued', 'overview.delivering': 'Active', 'overview.waiting': 'Waiting', 'overview.paused': 'Paused',
        'overview.modelRole': 'Model only', 'overview.inherited': '{value} (inherited)', 'overview.copied': 'Copy',
        'load.tasks': '{state} · Active {running} · Queued {queued} · Free {left}', 'load.last': 'Last delivery: {time}',
        'watch.label': 'Stopped without delivery', 'watch.action': 'Check and resume', 'watch.note': 'Check existing output first. The original member may repeat external actions.',
        'watch.reason': 'Turn {turn} ended ({reason}) without a channel result.', 'watch.resume': 'Output checked. Continue the original task without repeating existing work.',
        'current.title': 'Return to “{channel}” · {status} · {goal}', 'current.children': 'Waiting for subtasks', 'current.dependency': 'Waiting for dependencies',
        'avatar.usage': 'Context {used} / {window} · {pct}%',
        'avatar.usageUnknown': 'Context usage unknown',
        'roster.edit': 'Avatar and order', 'roster.local': 'Saved in this browser only. No upload. Order does not change the lead or assignments.',
        'quick.hint': 'Right-click or Shift+F10 for shortcuts', 'quick.mention': 'Mention @{name}', 'quick.chat': 'Open private chat',
        'quick.model': 'Model and permissions', 'quick.bio': 'Edit introduction', 'quick.changed': 'The member or channel changed. Open the menu again.',
        'quick.broadcast': 'Turn off broadcast or remove the group mention before addressing this member.',
        'quick.conflict': 'Check the member name and leading mentions. The original draft was not changed.',
        'roster.drag': 'Drag to reorder, or use Alt + ↑ / ↓', 'roster.up': 'Move up', 'roster.down': 'Move down',
        'roster.moved': 'Moved {name} to position {position}', 'roster.position': '{position} of {count}',
        'roster.glyph': 'Letter or emoji', 'roster.invalid': 'Enter one visible letter or emoji, or leave blank to use the initial.',
        'roster.color': 'Avatar color', 'roster.auto': 'Default color', 'roster.colors': 'Red、Orange、Gold、Green、Teal、Blue、Purple、Pink',
        'roster.photo': 'Choose image', 'roster.photoHint': 'JPG, PNG or WebP, up to 2 MB. Cropped to a centered square.',
        'roster.photoError': 'Cannot read this image. Check its format and size.', 'roster.clearPhoto': 'Remove image',
        'roster.apply': 'Save avatar', 'roster.reset': 'Reset avatar', 'roster.saved': 'Avatar updated', 'roster.pending': 'Save or reset your avatar before moving.',
        'roster.volatile': 'Cannot save in browser storage. Changes apply in this window only.', 'roster.clearFailed': 'Could not clear local avatar preferences.',
        'panel.label': 'Channels',
        'composer.hint': 'Enter sends · Shift+Enter or Ctrl+Enter breaks a line',
        'route.leader': 'Default: lead · {names}', 'route.direct': 'Assign to {names}',
        'route.plan': 'Plan first · {names} ({count})', 'route.parallel': 'Send individually · {names} ({count})',
        'route.broadcast': 'This sends a separate task to all {count} members', 'route.more': '{names} and others',
        'route.unknown': 'Unrecognized mention. Choose a member from the list.', 'route.missing': 'No lead found. Check channel settings.',
        'route.list': 'Full recipient list', 'route.inline': 'Mention members at the start to assign work, not in the body.',
        'receipt.newest': 'Shows the newest task first (sorted by last activity)',
        'cancel.reason': 'Cancel reason (optional)',
        'cancel.send': 'Cancel task',
        'cancel.note': 'The server records this as one cancel and notifies the leader; no new leader task.',
        'cancel.byUser': 'Cancelled by user',
        'cancel.resume': 'Resume task',
        'cancel.resumed': 'Task resumed on your instruction.',
        'answer.title': 'Answer by tapping',
        'answer.free': 'Type your own answer',
        'answer.submit': 'Submit answer',
        'answer.retry': 'Retry answer',
        'answer.placeholder': 'Answer the member…',
        'answer.hint': 'Enter breaks a line · Submit sends the answer',
        'discussion.expand': 'Show discussion turns',
        'discussion.collapse': 'Hide discussion turns',
        'discussion.title': 'Pair discussion · {topic}',
        'discussion.turn': 'Turn {number} · {member} · {status}',
        'discussion.loading': 'Loading discussion text…',
        'discussion.turnFail': 'Turn {number} text failed to load: {error}',
        'discussion.turnRetry': 'Reload',
        'source.workspace': 'Workspace',
        'source.more': 'More sessions',
        'source.memberOf': 'Member session ({channel})',
        'source.running': 'running',
        'source.filter': 'Type a session name to filter',
        'source.none': 'No session matches this filter',
        'source.clear': 'Clear filter',
        'guide.title': 'Which role or session should I choose?',
        'guide.start': 'New to groups? Pick Standard to start fresh. To choose a particular model, including a local one, pick Add by model.',
        'guide.axes': 'The role sets how the assistant uses tools. The model generates its answers. Permissions govern what actions are allowed. Choose the group lead separately; any member can receive tasks.',
        'guide.new': 'Start a new session: pick a role or select a model',
        'guide.history': 'Start with history: use the original or make a copy',
        'guide.example': 'Example: ',
        'guide.tempLabel': 'Add by model',
        'guide.temp': 'Create a fresh channel member, then choose its model explicitly. It uses the channel member toolset; you do not need a custom role.',
        'guide.tempEx': 'Select your local model to review a draft. Choose read-only permissions if it should not edit files.',
        'guide.link': 'Add the original session, not a copy. It keeps its history, model and permissions. Channel tasks enter that same conversation. Choose an idle, unarchived ordinary session with history in this workspace that is not already assigned to a channel.',
        'guide.linkEx': 'Bring the assistant that discussed your budget into the group to check the numbers. A channel alias does not rename its session; removing the member does not delete it.',
        'guide.fork': 'Create a separate member session from the saved history of a source session. The copy starts with that context, but future conversations are not written back to each other.',
        'guide.forkEx': 'Explore an alternative design without changing the original conversation. A fork copies conversation history, not workspace files.',
        'guide.standard': 'Start a general-purpose assistant. It can use file search, reading, editing and shell tools directly. Choose this for most tasks.',
        'guide.standardEx': 'Find the group dialog, change a label and run a check. File writes still depend on permissions.',
        'guide.ptc': 'Start an assistant that calls its tools through a program. It can loop, filter and combine results without returning each intermediate result to the model. This is an execution style, not a stronger model.',
        'guide.ptcEx': 'Check the versions of 50 plugins and report only mismatches. For a single text edit, Standard is simpler.',
        'guide.minimal': 'Start a terminal-oriented assistant with fewer dedicated file tools. Its shell keeps the current directory and variables across commands. Minimal does not mean read-only.',
        'guide.minimalEx': 'Set a variable, change directory and run a sequence of builds. Use permissions, not this role, to restrict edits.',
        'guide.cordis': 'Start an assistant for work on DSH itself. It can inspect the interfaces and UI slots exposed by the running host, in addition to editing code.',
        'guide.cordisEx': 'Find out why a DSH plugin button is absent from the sidebar. For unrelated application development, use Standard.',
        'guide.group-member': 'Create a member using the channel plugin preset. Its instructions identify its channel role, and its default toolset resembles Standard. Use Add by model instead to select a specific model now.',
        'guide.group-memberEx': 'Name the member Proofreader and assign it review tasks. Other roles listed here can take channel tasks too.',
        'guide.custom': 'Start a new session with this custom role. Its configuration determines its tools and behavior; the role name does not grant permissions.',
        'preset.standard': 'Standard',
        'preset.ptc': 'PTC',
        'preset.minimal': 'Minimal',
        'preset.cordis': 'Cordis',
        'draft.link': 'Use existing session directly',
        'draft.fork': 'Fork an existing session',
        'draft.nameLabel': 'Member name',
        'draft.aliasLabel': 'Channel alias',
        'draft.roleLabel': 'Role or member source',
        'draft.linkLabel': 'Session to join',
        'draft.forkLabel': 'Session to fork',
        'draft.source': 'Select source session',
        'draft.noSource': 'No eligible source session',
        'draft.loadingSources': 'Loading source sessions…',
        'draft.previousSource': 'Previous selection: {name} (choose again or retry original request)',
        'draft.forkHint': 'Create an independent copy from the currently saved history; the source is unchanged.',
        'draft.invalidSource': 'Member {number}: select an eligible source session.',
        'draft.duplicate': 'Select each source session only once in this group.',
        'create.title': 'New group channel', 'create.channel': 'Channel name', 'create.example': 'e.g. Product review',
        'create.workspace': 'Workspace', 'create.chooseWorkspace': 'Select a workspace', 'create.addWorkspace': '＋ Add workspace…',
        'create.info': 'Channel details', 'create.members': 'Group members', 'create.lead': 'Lead', 'create.member': 'Member',
        'create.add': '＋ Add member', 'create.remove': 'Remove member', 'create.makeLead': 'Make this member the lead',
        'create.advanced': 'Advanced settings', 'create.advancedHint': 'Channel instructions, request handling, reasoning and permissions',
        'create.instructions': 'Channel instructions (optional, apply to everyone)', 'create.written': 'Instructions set',
        'create.placeholder': 'Background, scope, output format or team agreements', 'create.mode': 'When a request is unclear',
        'create.ask': 'Ask me in the channel', 'create.auto': 'Handle automatically', 'create.autoHint': 'Members decide or ask the lead.',
        'create.commit': 'Create and open channel', 'create.busy': 'Creating…', 'create.retry': 'Retry channel creation',
        'create.pending': 'The channel session exists. A retry will use the same channel ID.',
        'create.needName': 'Enter a channel name.', 'create.needWorkspace': 'Choose an available workspace.',
        'create.needMember': 'Enter a name for member {number}.', 'create.duplicateName': '“{name}” is already used. Choose another name.',
        'create.needModel': 'Select a role or model for “{name}”.', 'create.noModel': 'No models available. Choose a role or configure a model first.',
        'create.link': 'Future tasks go to the original conversation.', 'create.loading': 'Loading roles and models…',
        'create.catalogError': 'Unable to load roles or models: {error}', 'create.workspaceError': 'Unable to load workspaces',
        'create.permissionError': 'Unable to load permissions: {error}', 'create.model': 'Choose a model', 'create.defaultEffort': 'Model default',
        'source.mode': 'How to add',
        'source.new': 'New member', 'source.create': 'Create and add', 'source.role': 'Assistant role',
        'source.replace': 'Replace member', 'source.replaceTitle': 'Replace “{name}”', 'source.replaceLead': 'Replace lead “{name}”',
        'source.replaceHint': 'The original member leaves only when the new one is ready. Chats and history are kept. The introduction and unfinished work are not transferred.',
        'source.replaceLeadHint': 'The new member becomes the lead. Finish all channel tasks first.',
        'source.replaceBusy': 'Wait for the original member to be idle and finish their tasks, discussions and handoffs.',
        'source.replaceChanged': 'The original member has changed. Close and select the member again.',
        'source.vacancy': 'The chat for “{name}” was deleted. They are off the roster.', 'source.fill': 'Fill vacancy', 'source.dismiss': 'Dismiss',
        'source.dismissConfirm': 'Dismiss the vacancy for “{name}”? Existing tasks and history will be kept.',
        'source.missingLead': 'Select a lead above or fill the former lead’s vacancy.', 'source.chooseLead': 'Choose a lead',
        'source.directOnly': 'No lead: mention an active member at the start of your message or select a lead first.', 'source.paused': 'Chat deleted · Paused',
        'source.fillHint': 'The original chat is gone. Channel history stays. Transfer eligible tasks or cancel and reassign them; work is not inherited.',
        'source.fillLead': 'The new member will become the lead.', 'source.fillMember': 'The new member joins without changing the lead.',
        'source.filled': '“{name}” joined the team', 'source.gone': 'Chat deleted · History only', 'source.closedQuestion': 'Question closed: chat deleted',
        'source.replaceConfirm': 'Confirm replacement', 'source.back': 'Back to members',
        'source.replaceName': 'Member name (can keep the original)', 'source.tooLong': 'Use up to 64 characters or keep the original name.',
        'source.newHint': 'Create a separate session in this workspace without copying existing chats. For a specific model, choose “Add by model” under Assistant role.',
        'source.nameRequired': 'Enter a member name.', 'source.modelRequired': 'Select a model.',
        'source.replaceSame': 'Replaced the session for “{name}” and kept the original name.',
        'source.forkNow': 'Create an independent copy of the saved conversation now. The original session is unchanged.',
        'source.replaceDone': 'Replaced “{old}” with “{name}”', 'source.added': 'Added “{name}”',
        'source.syncPending': 'Roster saved, but session sync failed. Restart DSH and check “{name}” instead of adding again.',
        'source.linkedDone': 'Linked the original session “{name}”.', 'source.copyQueued': 'Copy requested. Check progress below.',
        'source.copy': 'Create a copy',
        'source.copyHint': 'Create an independent copy in this workspace with the source conversation history, role and model. The source session is unchanged.',
        'source.direct': 'Join directly',
        'source.directAction': 'Add original session to channel',
        'source.directHint': 'Use the original session for channel tasks without creating a copy. Channel tasks and private chat share its context. The channel name for this member does not change the session title.',
        'source.directLimits': 'Choose an unarchived ordinary session in this workspace with existing conversation history, no active turn or pending input, and no existing channel membership.',
        'source.directEmpty': 'No eligible session in this workspace. You can also choose “Create a copy”.',
        'source.directName': 'Name in channel (optional; defaults to session title)',
        'member.directSettings': 'This member uses the original session. Manage its role, model and permissions in that session.',
        'member.model': 'Model',
        'member.effort': 'Reasoning level',
        'member.permission': 'Permission level',
        'member.permissionInherit': 'Follow default: {name}',
        'member.permissionStale': '{value} (not in the current catalog)',
        'permission.readOnly': 'Read Only',
        'permission.workspaceWrite': 'Workspace Write',
        'permission.fullAccess': 'Full access',
        'permission.auto': 'Auto review',
        'sidebar.toggle': 'Open or close the right sidebar',
        'sidebar.label': 'Sidebar',
        'navigation.collapse': 'Hide channels and members',
        'navigation.expand': 'Show channels and members',
        'file.reference': 'Reference file',
        'file.pickerTitle': 'Choose workspace files',
        'file.pickerHint': 'Search by name or path; open a folder to continue.',
        'file.search': 'Search workspace files…',
        'file.loading': 'Searching files…',
        'file.empty': 'No matching files',
        'file.up': 'Up',
        'file.done': 'Done',
        'file.remove': 'Remove reference',
        'file.added': '{count} files referenced',
        'file.checking': 'Checking file…',
        'file.missing': 'This file is no longer available; remove the reference and retry',
        'file.unavailable': 'Could not read workspace files: {error}',
        'file.open': 'Open file preview',
        'file.panelPreview': 'In-channel preview',
        'file.openFailed': 'Could not open the file: {error}',
        'file.path': 'Workspace path: {path}',
        'file.stale': 'Reference unavailable',
        'file.directory': 'Folder',
        'file.invalidSend': 'Remove unavailable file references before sending',
        'file.max': 'At most 24 attachments and references per message',
        'file.upload': 'Add attachments',
        'file.drag': 'Drop files in the channel to attach them without sending.',
        'file.release': 'Drop to attach in “{channel}”', 'file.dropHint': 'Up to 12 files · Nothing will be sent automatically',
        'file.folder': 'Folders cannot be attached. No files added. Select individual files instead.',
        'file.dropFailed': 'Could not read the dropped files. Nothing added. Try Add attachments instead.',
        'file.dropChanged': 'The channel or composer changed. Check the current channel, then drop the files again.',
        'file.uploadMax': 'At most 12 uploaded attachments per message',
        'file.uploadSize': 'At most 20 MiB per uploaded file and 50 MiB in total',
        'file.uploading': 'Uploading…',
        'file.uploadFailed': 'Upload failed',
        'file.removeUpload': 'Remove attachment',
        'file.uploadPending': 'Wait for uploads to finish or remove failed attachments',
        'file.validating': 'Checking file references…',
        'file.noSession': 'This channel has no session available for preview',
        'member.roleModel': 'Follow role',
        'activity.name': 'Member activity',
        'activity.count': '{count} active members',
        'activity.empty': 'No tasks running',
        'activity.claiming': 'Picking up a task',
        'activity.thinking': 'Thinking',
        'activity.tool': 'Running {name}',
        'activity.approval': 'Waiting for approval',
        'activity.processing': 'Processing',
        'activity.suspected': 'Still thinking',
        'task.pause': 'Pause task',
        'task.resend': 'Resend task',
        'task.manuallyPaused': 'Paused',
        'task.stopping': 'Waiting for the previous turn to end',
        'broadcast.enabled': 'Send to everyone is on',
        'broadcast.scope': 'Messages go individually to all {count} members until switched off.',
        'broadcast.turnOff': 'Turn off send to everyone',
        'activity.writing': 'Writing a file',
        'activity.writingFile': 'Writing {file}',
        'activity.discussing': 'Discussing with {members}',
        'activity.discussion': 'In discussion',
        'activity.planning': 'Planning assignments',
        'activity.close': 'Close member activity',
        'activity.live': 'Live member activity',
        'activity.idle': 'Idle',
        'activity.idleShort': 'No activity',
        'activity.collapse': 'Collapse member activity',
        'activity.expand': 'Expand member activity',
        'member.roleEffort': 'Set by role',
        'member.effortDefault': 'Follow model default',
        'member.permissionDefault': 'Follow default permission',
        'member.save': 'Save execution options',
        'member.clearModel': 'Clear model choice',
        'member.restoreEffort': 'Restore default reasoning',
        'member.restorePermission': 'Restore default permission',
        'bulk.title': 'Batch member settings', 'bulk.caption': 'Model, reasoning and permissions', 'bulk.all': 'Select all available', 'bulk.clear': 'Clear selection',
        'bulk.count': '{count} selected · {max} available', 'bulk.legacy': 'Legacy channels do not support batch settings.', 'bulk.linked': 'Linked session',
        'bulk.preparing': 'Not ready', 'bulk.pending': 'Pending', 'bulk.error': 'Apply failed', 'bulk.dirty': 'Save individual changes first',
        'bulk.help': 'Only selected active members are affected. Edit linked sessions directly. Resolve pending or failed changes in the member list first.',
        'bulk.keep': 'No change', 'bulk.reset': 'Restore inherited', 'bulk.resetEffort': 'Restore default effort', 'bulk.inherit': 'Inherited', 'bulk.unknown': 'Unknown',
        'bulk.effortHelp': 'Only effort levels supported by all target models are listed. Switching models without an explicit effort restores the inherited or new model default.',
        'bulk.select': 'Select members to configure.', 'bulk.fields': 'Choose at least one setting.', 'bulk.same': 'Selected members already have these settings.',
        'bulk.stale': 'Members or settings changed. Review your selection and preview again.', 'bulk.unavailable': 'Some selections are unavailable. Select again or clear them.',
        'bulk.invalid': 'A choice is no longer available or not supported by every target model. Select again.', 'bulk.noDefault': 'Some members lack inherited settings. Select explicit values or fewer members.',
        'bulk.preview': 'Preview changes', 'bulk.review': 'Review changes · {count} members', 'bulk.edit': 'Back to edit', 'bulk.commit': 'Confirm and save for {count} members',
        'bulk.warning': 'Changing or restoring permissions can expand file writes and command execution. I reviewed each member’s target permissions.',
        'bulk.saved': 'Saved settings for {count} members. They apply before the next turn.', 'bulk.syncError': 'Saved, but some members failed to apply settings. Check the member list; do not resubmit the batch.',
        'bulk.retry': 'Retry these changes', 'bulk.changed': 'Only {count} members will be updated. Unlisted settings stay as they are.', 'bulk.noChange': 'Unchanged, skipped',
        'member.current': 'Current',
        'member.pending': 'Pending (next turn)',
        'member.applied': 'Applied before the next turn',
        'task.runningFor': 'Running {duration}',
        'task.waitingFor': 'Waiting/idle {duration}',
        'task.executedFor': 'Executed {duration}',
        'task.totalFor': 'Total {duration}',
        'task.notStarted': 'Not started yet',
        'task.timingUnknown': 'Legacy record has no execution time',
        'task.noTiming': 'Time not recorded',
        'task.blockedBy': 'Blocked by {count} unfinished subtasks',
        'task.blockedDiscussion': 'Discussion running: turn {turn}/5 · {member} · {status}',
        'task.blockedWaiting': 'Still waiting for subtasks',
        'task.blockedReason': 'Reason: {reason}',
        'task.openChild': 'Expand subtask',
        'task.jumpChild': 'Jump to subtask source',
        'task.canSummarize': 'Can submit summary',
        'task.cannotSummarize': 'Cannot summarize yet',
        'task.summaryChildren': '{count} unfinished subtasks remain',
        'task.summaryDiscussion': 'The pair discussion is still running',
        'task.summaryWaiting': 'Still waiting for subtasks',
        'task.handoffs': 'Handoff chain ({count})',
        'task.handoffReason': 'Reason: {reason}',
        'task.handoffProgress': 'Progress: {progress}',
        'task.handoffAt': 'Time: {time}',
        'task.reference': 'Related task',
        'task.referenceStatus': 'Status: {status}',
        'task.referenceMember': 'Member: {member}',
        'task.referenceInstruction': 'Assignment: {instruction}',
        'task.openReference': 'Expand task',
        'task.jumpReference': 'Jump to source message',
        'duration.seconds': '{seconds}s',
        'duration.minutes': '{minutes}m {seconds}s',
        'duration.hours': '{hours}h {minutes}m',
        'task.transfer': 'Transfer',
        'task.transferSend': 'Transfer to the chosen member',
        'task.transferReason': 'Transfer reason (optional)',
        'task.openSession': 'Open the member session',
        'task.cancelled': 'Cancelled',
        'task.retry': 'Retried',
        'settings.title': 'Channel “{channel}” settings and members',
        'read.unread': '{count} unread', 'read.waiting': 'Reply · {count}', 'read.active': '{count} active',
        'reminder.done': 'Task complete', 'reminder.reply': 'Reply needed', 'reminder.approval': 'Approval needed', 'reminder.question': 'Session question', 'reminder.plan-review': 'Review plan',
        'reminder.task': 'View task', 'reminder.session': 'Open member session to respond', 'reminder.hide': 'Dismiss reminder without changing the task',
        'reminder.more': '+{count} more', 'reminder.less': 'Collapse', 'reminder.stale': 'This reminder has expired. Check current task status.',
        'read.latest': 'Jump to latest ↓', 'read.new': 'New messages: {count} ↓',
        'nav.pin': 'Pin channel', 'nav.unpin': 'Unpin channel', 'nav.pinned': 'Pinned',
        'nav.up': 'Move channel up', 'nav.down': 'Move channel down', 'nav.current': 'Current channel: {name}',
        'nav.workspace': 'Workspace', 'nav.count': '{count} channels', 'nav.list': 'Channel list',
        'nav.drag': 'Drag to reorder in this group or use ⋯ to move up or down', 'nav.changed': 'Channel list changed. Try again.',
        'nav.local': 'Storage unavailable. Changes apply only in this window.',
        'channel.more': 'More actions for {channel}', 'channel.rename': 'Rename channel', 'channel.name': 'New channel name',
        'diag.title': 'Redacted diagnostics', 'diag.preview': 'Preview and export',
        'start.title': 'Your group is ready', 'start.note': 'Send a message now or adjust these optional settings first.',
        'start.ready': 'Type a request below and check the recipients before sending.', 'start.preparing': 'Preparing group members…',
        'start.rules': 'Describe the channel', 'start.rulesHint': 'Set shared goals and working agreements',
        'start.bio': 'Add an introduction', 'start.bioHint': 'Describe what {name} specializes in',
        'start.model': 'Choose a model', 'start.modelHint': '{name} can keep the role default',
        'start.modelError': 'Check model', 'start.retryHint': 'Execution settings failed for {name}',
        'start.count': '{count} more', 'start.saved': 'Channel description saved',
        'diag.note': 'Only the preview and export are redacted. Do not share a full screenshot. This snapshot contains local counts and states, not names, IDs, paths, model settings, messages or raw errors. No automatic upload.',
        'diag.summary': '{members} active members · {open} open tasks · {waiting} waiting · {paused} paused',
        'diag.cached': 'Read warning: counts may come from a cached channel.', 'diag.missing': 'Channel record missing. No roster or task counts available.',
        'diag.unreadable': 'Channel unavailable. Member and task counts omitted.', 'diag.list': 'Channel listing unavailable. No channel selected.',
        'diag.refresh': 'Update snapshot', 'diag.copy': 'Copy diagnostics', 'diag.save': 'Export JSON', 'diag.copied': 'Preview copied',
        'diag.manual': 'Clipboard unavailable. Select all in the preview and copy manually.', 'diag.updated': 'Snapshot updated from this screen',
        'diag.saved': 'Download requested. If it does not start, use Copy.', 'diag.saveFailed': 'Download unavailable. Copy the preview instead.',
        'channel.save': 'Save', 'channel.cancel': 'Cancel', 'channel.settings': 'Settings and members', 'channel.add': 'Add member',
        'channel.renamed': 'Channel renamed to “{channel}”', 'channel.pending': 'Channel renamed. Sidebar titles will retry on restart.',
        'settings.removeChannel': 'Disband group (remove channel)',
        'settings.removeConfirm': 'Remove channel “{channel}”?\nWorkspace: {workspace}\n\nThe channel will leave the list and its entry will be archived. Member chats remain available. Records and attachments stay in the workspace.\n\nYou cannot undo this in the plugin.',
        'settings.removed': 'Removed channel “{channel}”',
        'settings.removeBlocked': 'Finish or cancel all open tasks before removing this channel.',
        'settings.removeForks': 'Complete or cancel pending member forks first.',
        'appearance.label': 'Channel appearance',
        'appearance.conversation': 'Conversation',
        'appearance.conversationDescription': 'Show messages as chat bubbles.',
        'appearance.layout': 'Message layout',
        'appearance.palette': 'Colors',
        'appearance.focus': 'Focus',
        'appearance.focusDescription': 'Read a chronological log and switch to a dedicated task page.',
        'taskPosition.label': 'Task pane position',
        'taskPosition.auto': 'Follow layout',
        'taskPosition.left': 'Left',
        'taskPosition.right': 'Right',
        'taskPosition.top': 'Above messages',
        'taskPosition.composer': 'Directly above the composer',
        'taskPosition.hint': 'On narrow windows, side panes move above the messages. In Focus with Follow layout selected, tasks only appear on the Tasks page.',
        'appearance.blue': 'Classic blue',
        'appearance.sage': 'Pine green',
        'appearance.graphite': 'Graphite',
        'appearance.amber': 'Warm amber',
        'appearance.violet': 'Dusk violet',
        'focus.label': 'Focus view',
        'focus.messages': 'Messages',
        'focus.tasks': 'Tasks',
        'appearance.colorsAndBackground': 'Colors and background',
        'background.label': 'Background',
        'background.default': 'Follow layout and colors',
        'background.custom': 'Using a custom still image',
        'background.choose': 'Choose image',
        'background.reset': 'Restore default background',
        'background.hint': 'JPG, PNG or WebP up to 10 MB. Stored in this browser only.',
        'background.saving': 'Preparing background…',
        'background.type': 'Choose a JPG, PNG or WebP image.',
        'background.size': 'The image exceeds 10 MB.',
        'background.decode': 'The image could not be read. Try another file.',
        'background.storage': 'Background could not be saved. Check browser storage permissions or space.',
        'composer.settings': 'Composer',
        'composer.lockHeight': 'Lock composer height',
        'composer.lockHint': 'Keeps the composer at two lines. Scroll inside it to read longer drafts.',
        'composer.keep': 'Keep this channel’s text draft after restart',
        'composer.privacy': 'By default, drafts stay in this window. Enable to store unsent text in plain text in this browser at this site. Avoid sensitive content. Attachments, file references and private chats are excluded. Turning it off removes the local copy but keeps the text here.',
        'composer.unavailable': 'Draft storage is unavailable. Text stays in this window only.',
        'composer.saveFailed': 'Saving failed. Local writes stopped; your draft remains in this window.',
        'composer.cleanup': 'A plain-text draft may remain on this device. Check your browser’s site storage.',
        'composer.changed': 'Another window changed the saved draft. This window has stopped writing.',
        'composer.retryClear': 'Retry deleting local copy',
        'appearance.local': 'Applies immediately to this channel in this browser.',
        'history.title': 'Task history of channel “{channel}”',
        'history.tasks': 'Task history', 'history.results': 'Results', 'history.resultsTitle': 'Results for “{channel}”',
        'history.owner': 'Member', 'history.everyone': 'All members', 'history.allTime': 'All time', 'history.today': 'Today',
        'history.week': 'Last 7 days', 'history.month': 'Last 30 days', 'history.activity': 'Last activity', 'history.published': 'Delivered',
        'history.status': 'Completion', 'history.anyStatus': 'All statuses', 'history.done': 'Completed', 'history.delegated': 'Delegated', 'history.cancelled': 'Cancelled',
        'history.format': 'Delivery type', 'history.anyFormat': 'All results', 'history.withFiles': 'With files', 'history.textOnly': 'Text only',
        'history.match': 'Match', 'history.matches': '{count} matching tasks · Parents shown for context', 'history.total': 'Closed tasks: {count}',
        'history.summary': '{count} public results · {files} files', 'history.empty': 'No closed tasks yet.',
        'history.noResults': 'No public results yet. Published conclusions and files will appear here.',
        'history.noMatch': 'No matches. Change or clear the filters.', 'history.jump': 'Go to message', 'history.task': 'View source task',
        'history.full': 'Show full result', 'history.noText': 'File delivery', 'history.old': 'Older assignments: {count}', 'history.jumpOld': 'Show assignment in channel',
        'history.previous': 'Previous', 'history.next': 'Next', 'history.page': 'Page {number} of {pages}',
        'search.title': 'Search channel messages', 'search.keyword': 'Search public message text…', 'search.author': 'Author', 'search.type': 'Message type',
        'search.allAuthors': 'All authors', 'search.allKinds': 'All types', 'search.clear': 'Clear', 'search.close': 'Close',
        'search.message': 'Message', 'search.assignment': 'Assignment', 'search.result': 'Result', 'search.question': 'Question',
        'search.answer': 'Answer', 'search.thread': 'Discussion', 'search.transfer': 'Task transfer', 'search.user': 'You', 'search.member': 'Member',
        'search.removed': 'Removed', 'search.files': 'Attachment only', 'search.none': 'No matching public messages. Try another keyword or clear the filters.',
        'search.count': '{total} messages · Newest first · Select to jump', 'search.more': 'Load more ({count} left)',
      },
    }

    function fallbackText(key, params) {
      const template = dictionaries.zh[key] ?? key
      return template.replace(/\{(\w+)\}/gu, (_, name) => String(params?.[name] ?? ''))
    }

    function textFor(ctx, key, params) {
      if (typeof ctx?.locale?.bind === 'function') {
        try {
          const translated = ctx.locale.bind(LOCALE_NS)(key, params)
          if (typeof translated === 'string' && translated) return translated
        } catch (ignored) {
          // A missing namespace on an older host falls back to the Chinese text.
        }
      }
      return fallbackText(key, params)
    }

    // Escape, initial focus, and focus back to the opening button on close.
    function useModalBehaviour(sectionRef, onClose, busy) {
      const restore = React.useRef(null)
      const current = React.useRef({ onClose, busy })
      current.current = { onClose, busy }
      React.useEffect(() => {
        restore.current = document.activeElement
        const section = sectionRef.current
        const first = section?.querySelector('[data-gc-initial-focus]') ?? section?.querySelector('input, textarea, select, button')
        if (first) first.focus()
        const keydown = event => {
          const top = [...document.querySelectorAll('.gc-modal[aria-modal=true]')].at(-1)
          if (event.key === 'Escape' && !current.current.busy && top === sectionRef.current) {
            event.preventDefault()
            current.current.onClose()
          }
        }
        document.addEventListener('keydown', keydown)
        return () => {
          document.removeEventListener('keydown', keydown)
          const back = restore.current
          if (back && typeof back.focus === 'function' && document.contains(back)) back.focus()
        }
      }, [sectionRef])
    }

    function remoteError(result) {
      return new Error(`${result.error.code}: ${result.error.message}`)
    }

    // A native select keeps its own width from the longest option, so labels that
    // list task names are bounded; the dialog body shows the full text.
    const boundedLabel = text => text.length <= 66 ? text : text.slice(0, 65) + '…'

    function channelAnchorIds(id) {
      return [`session-${id}`, `channel-${id}`]
    }

    function modal(node) {
      return typeof document === 'undefined' ? node : ReactDOM.createPortal(node, document.body)
    }

    function activeSession(sessions) {
      return Object.values(sessions.byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
    }

    function chooseWorkspace(sessions, workspaceState) {
      const active = activeSession(sessions)
      const activeWorkspace = active && workspaceState.items.find(item => item.sessionIds.includes(active.id))
      return activeWorkspace ?? workspaceState.items[0]
    }

    async function readChannel(ctx, sourceSessionId, id, expectedVersion) {
      const path = `${CHANNEL_DIRECTORY}/${id}.json`
      const parts = []
      let offset = 1
      let limit = 5000
      let version
      while (true) {
        const response = await ctx.remote.workspaceFiles.read(sourceSessionId, path, { offset, limit }, AbortSignal.timeout(12000))
        if (!response.ok) {
          if (['workspace-file/too-large', 'gateway/bad-request'].includes(response.error.code) && limit > 1) {
            limit = Math.max(1, Math.floor(limit / 2))
            continue
          }
          throw remoteError(response)
        }
        const page = response.value
        if (page.offset !== offset) throw new Error('频道记录分页位置不连续，请稍后刷新')
        if (version !== undefined && version !== page.version) throw new Error('频道记录读取期间发生变化，请稍后刷新')
        version = page.version
        if (expectedVersion !== undefined && expectedVersion !== version) throw new Error('频道记录刚刚更新，请稍后刷新')
        if (!page.eof && page.lines === 0) throw new Error('频道记录分页没有继续返回内容')
        if (page.lines > 0) parts.push(page.text)
        if (page.eof) break
        offset += page.lines
      }

      const channel = JSON.parse(parts.join('\n'))
      // Early channel files recorded an independently minted Session id. The
      // caller checks that recorded id against the host's workspace membership.
      if (![1, 2].includes(channel?.version) || channel.id !== id || typeof channel.sessionId !== 'string' || !channel.sessionId) {
        throw new Error('频道记录与频道会话标识不匹配')
      }
      if (!Array.isArray(channel.members) || !Array.isArray(channel.messages) || !Array.isArray(channel.tasks)) {
        throw new Error('频道记录缺少成员、消息或任务列表')
      }
      return { channel, version }
    }

    async function readWorkspaceText(ctx, sourceSessionId, path) {
      const parts = []
      let offset = 1
      let limit = 5000
      let version
      while (true) {
        const response = await ctx.remote.workspaceFiles.read(
          sourceSessionId, path, { offset, limit }, AbortSignal.timeout(12000),
        )
        if (!response.ok) {
          if (['workspace-file/too-large', 'gateway/bad-request'].includes(response.error.code) && limit > 1) {
            limit = Math.max(1, Math.floor(limit / 2))
            continue
          }
          throw remoteError(response)
        }
        const page = response.value
        if (page.offset !== offset) throw new Error('文件分页位置不连续，请稍后刷新')
        if (version !== undefined && version !== page.version) throw new Error('讨论正文读取期间发生变化，请稍后刷新')
        version = page.version
        if (page.lines > 0) parts.push(page.text)
        if (page.eof) return parts.join('\n')
        if (page.lines === 0) throw new Error('文件分页没有继续返回内容')
        offset += page.lines
      }
    }

    function isMissingDirectory(result) {
      return result.error && result.error.code === 'workspace-file/not-found'
    }

    function useChannels(ctx, sessions, workspaceState, enabled = true) {
      const appState = useAppState()
      const workspaceKey = `${workspaceState.state}:${workspaceState.phase}:${workspaceState.items.map(workspace => `${workspace.workspaceId}:${workspace.sessionIds.join(',')}`).join('|')}`
      const [state, setState] = React.useState({ rows: [], loading: true, error: '' })
      const latestRows = React.useRef(new Map())
      const refreshGeneration = React.useRef(0)

      const workspaceSources = workspace => {
        const recorded = [...latestRows.current.values()]
          .filter(row => row.workspaceId === workspace.workspaceId && workspace.sessionIds.includes(row.sourceSessionId))
          .map(row => row.sourceSessionId)
        const listed = workspace.sessionIds.filter(id => sessions.ids.includes(id))
        return [...new Set([...recorded, ...listed, ...workspace.sessionIds])]
      }

      React.useEffect(() => {
        if (!enabled) return
        let alive = true
        let busy = false
        const generation = ++refreshGeneration.current
        setState(current => current.loading ? current : { ...current, loading: true })
        const refresh = async () => {
          if (busy) return
          busy = true
          try {
            const listed = await Promise.all(workspaceState.items.map(async workspace => {
              const candidates = workspaceSources(workspace)
              if (!candidates.length) {
                return { workspace, sourceSessionId: null, entries: [], error: '' }
              }
              let lastFailure
              for (const sourceSessionId of candidates) {
                const response = await ctx.remote.workspaceFiles.list(
                  sourceSessionId,
                  CHANNEL_DIRECTORY,
                  AbortSignal.timeout(12000),
                )
                if (response.ok) {
                  return {
                    workspace,
                    sourceSessionId,
                    entries: response.value.entries.filter(entry => entry.type === 'file' && CHANNEL_ID.test(entry.name.replace(/\.json$/i, '')) && entry.name.toLowerCase().endsWith('.json')),
                    error: response.value.truncated ? '频道目录条目超过 DSH workspaceFiles.list 的上限，当前列表可能不完整。' : '',
                    truncated: response.value.truncated,
                  }
                }
                if (isMissingDirectory(response)) {
                  const rootResponse = await ctx.remote.workspaceFiles.list(
                    sourceSessionId,
                    '.',
                    AbortSignal.timeout(12000),
                  )
                  if (rootResponse.ok) return { workspace, sourceSessionId, entries: [], error: '' }
                  lastFailure = rootResponse
                  if (!['gateway/lookup-not-found', 'session/not-found', 'workspace-file/not-found'].includes(rootResponse.error.code)) break
                  continue
                }
                lastFailure = response
                if (!['gateway/lookup-not-found', 'session/not-found'].includes(response.error.code)) break
              }
              return { workspace, sourceSessionId: null, entries: [], error: lastFailure ? remoteError(lastFailure).message : '' }
            }))

            const nextRows = await Promise.all(listed.flatMap(directory => {
              const cachedRows = [...latestRows.current.values()].filter(row => row.workspaceId === directory.workspace.workspaceId)
              const entries = [...directory.entries]
              if (directory.truncated) {
                for (const cached of cachedRows) {
                  if (!entries.some(entry => entry.name.replace(/\.json$/i, '') === cached.id)) {
                    entries.push({ name: `${cached.id}.json`, type: 'file' })
                  }
                }
              }
              if (!directory.sourceSessionId) {
                return cachedRows.filter(row => directory.workspace.sessionIds.includes(row.channel?.sessionId))
                  .map(row => ({ ...row, offline: true, error: directory.error || '无法找到可读取此工作区的 DSH 会话。' }))
              }
              return entries.map(async entry => {
                const id = entry.name.replace(/\.json$/i, '')
                const cacheKey = `${directory.workspace.workspaceId}/${id}`
                const cached = latestRows.current.get(cacheKey)
                try {
                  const path = `${CHANNEL_DIRECTORY}/${entry.name}`
                  const recordedAnchor = cached && directory.workspace.sessionIds.includes(cached.sourceSessionId)
                    ? cached.sourceSessionId
                    : undefined
                  const mappedAnchor = directory.workspace.sessionIds.find(sessionId =>
                    channelAnchorIds(id).some(anchorId => anchorId.toLowerCase() === sessionId.toLowerCase()))
                  let statSource = recordedAnchor || mappedAnchor || directory.sourceSessionId
                  let statResponse = await ctx.remote.workspaceFiles.stat(statSource, path, AbortSignal.timeout(12000))
                  if (!statResponse.ok && statSource !== directory.sourceSessionId
                    && ['gateway/lookup-not-found', 'session/not-found'].includes(statResponse.error.code)) {
                    statSource = directory.sourceSessionId
                    statResponse = await ctx.remote.workspaceFiles.stat(statSource, path, AbortSignal.timeout(12000))
                  }
                  if (!statResponse.ok) throw remoteError(statResponse)
                  const version = statResponse.value.version
                  if (cached && cached.version === version
                    && directory.workspace.sessionIds.includes(cached.channel?.sessionId)) {
                    return { ...cached, offline: false, error: directory.error || '' }
                  }
                  const result = await readChannel(ctx, statSource, id, version)
                  if (!directory.workspace.sessionIds.includes(result.channel.sessionId)) {
                    // An external session deletion may leave the JSON behind. Never
                    // reserve members from that snapshot; Host rechecks persistence.
                    return null
                  }
                  return {
                    id,
                    channel: result.channel,
                    version: result.version,
                    sourceSessionId: result.channel.sessionId,
                    workspaceId: directory.workspace.workspaceId,
                    workspaceName: directory.workspace.title || directory.workspace.path,
                    error: directory.error || '',
                  }
                } catch (error) {
                  return {
                    ...(cached ?? {}),
                    id,
                    channel: directory.workspace.sessionIds.includes(cached?.channel?.sessionId) ? cached.channel : null,
                    sourceSessionId: cached?.sourceSessionId || directory.sourceSessionId,
                    workspaceId: directory.workspace.workspaceId,
                    workspaceName: directory.workspace.title || directory.workspace.path,
                    error: errorText(error),
                  }
                }
              })
            }))

            const rows = nextRows.filter(Boolean)
            const seen = new Set()
            const uniqueRows = rows.filter(row => {
              if (seen.has(row.id)) return false
              seen.add(row.id)
              return true
            })
            if (!alive || refreshGeneration.current !== generation) return
            latestRows.current = new Map(uniqueRows.map(row => [`${row.workspaceId}/${row.id}`, row]))
            const errors = [
              ...(workspaceState.state === 'error' && workspaceState.error
                ? [`${workspaceState.error.code}: ${workspaceState.error.message}`]
                : []),
              ...listed.flatMap(directory => directory.error ? [directory.error] : []),
            ]
            const readable = listed.filter(d => d.sourceSessionId && !d.error && !d.truncated)
              .map(d => d.workspace.workspaceId)
            setState({ rows: uniqueRows, readable, loading: false, error: [...new Set(errors)].join('\n') })
          } catch (error) {
            if (alive && refreshGeneration.current === generation) setState(current => ({ ...current, readable: [], loading: false, error: errorText(error) }))
          } finally {
            busy = false
          }
        }

        let timer
        const poll = async () => {
          await refresh()
          if (!alive) return
          const active = document.visibilityState === 'visible' && [...latestRows.current.values()].some(row => {
            const rooms = row.channel?.lounges
            return !row.offline && !row.error && (rooms?.chat?.round?.status === 'running' || rooms?.seminar?.round?.status === 'running')
          })
          timer = setTimeout(poll, active ? 900 : 4000)
        }
        void poll()
        return () => { alive = false; clearTimeout(timer) }
      }, [ctx, sessions.ids.join('|'), workspaceKey, appState.refreshToken, enabled])

      return state
    }

    function confirmSessionOnly(label) {
      return window.confirm(`「${label}」的原频道记录已找不到。\n\n是否仅复制来源会话已有的对话？不会额外导入原频道的公开消息，也不会修改原会话。\n\n若记录只是暂时移走，请取消并恢复文件后重试。`)
    }

    async function runCommand(ctx, sessionId, args, attachments = []) {
      const response = await ctx.remote.commands.execute(
        sessionId,
        `/group-channel ${JSON.stringify(args)}`,
        attachments,
        AbortSignal.timeout(20000),
      )
      if (!response.ok) throw remoteError(response)
      const result = response.value && response.value.result
      if (!result) throw new Error('DSH 未识别 /group-channel 命令；请确认频道插件已加载且当前会话可用')
      if (result.kind === 'error') {
        const match = /^\[missing-fork:(\d+):([a-f0-9]{64})\] /u.exec(result.text)
        if (!match || !['create', 'put-member', 'fork-member', 'retry-member-fork'].includes(args.op)) throw new Error(result.text)
        const index = Number(match[1])
        const member = args.op === 'create' ? args.members[index] : args.op === 'put-member' ? args.member : args
        if (!member || member.confirmedMissing || (args.op === 'create' || args.op === 'put-member') && member.kind !== 'fork') {
          throw new Error('来源频道状态已改变，请重新选择来源。')
        }
        const label = args.op === 'put-member' ? member.sourceSessionId : member.name || (args.op === 'create' ? `第 ${index + 1} 位成员` : '所选会话')
        if (!confirmSessionOnly(label)) throw new Error(args.op === 'retry-member-fork'
          ? '未立即复制，原分叉请求仍保留。如需移除，请在待处理项中点「取消」。'
          : '已取消本次分叉。请重新选择来源，或恢复原频道记录后重试。')
        const confirmed = { ...member, confirmedMissing: match[2] }
        const retry = args.op === 'create' ? { ...args, members: args.members.map((m, i) => i === index ? confirmed : m) }
          : args.op === 'put-member' ? { ...args, member: confirmed } : confirmed
        return runCommand(ctx, sessionId, retry, attachments)
      }
      return result
    }

    function usePresetRoster(ctx) {
      const [state, setState] = React.useState({ presets: [], models: [], loading: true, error: '' })
      React.useEffect(() => {
        let alive = true
        Promise.all([ctx.remote.agentPresets.list(), ctx.remote.models.catalog()]).then(([presetsResult, modelResult]) => {
          if (!presetsResult.ok) throw remoteError(presetsResult)
          if (!modelResult.ok) throw remoteError(modelResult)
          // DSH's built-in chat preset only exposes web tools and cannot call channel tools.
          const presets = presetsResult.value.presets.filter(row => !row.broken && row.id !== 'group-channel' && row.id !== 'chat')
          const models = modelResult.value.groups.flatMap(group => group.models.map(model => ({
            provider: group.id,
            providerName: group.name,
            id: model.id,
            name: model.name,
            // reasoning.efforts is provider-owned; keep it so the member form can
            // offer the levels this model actually supports.
            efforts: model.reasoning?.efforts ?? [],
            defaultEffort: model.reasoning?.defaultEffort,
          })))
          if (alive) setState({ presets, models, loading: false, error: '' })
        }).catch(error => {
          if (alive) setState(current => ({ ...current, loading: false, error: errorText(error) }))
        })
        return () => { alive = false }
      }, [ctx])
      return state
    }

    function usePermissionPresets(ctx) {
      const [state, setState] = React.useState({ options: [], defaultPreset: '', loading: true, error: '' })
      React.useEffect(() => {
        let alive = true
        const load = () => {
          ctx.remote.permissionPresets.catalog().then(response => {
            if (!response.ok) throw remoteError(response)
            const value = response.value
            if (alive) setState({
              options: Array.isArray(value.options) ? value.options : [],
              defaultPreset: typeof value.defaultPreset === 'string' ? value.defaultPreset : '',
              loading: false,
              error: '',
            })
          }).catch(error => {
            if (alive) setState(current => ({ ...current, loading: false, error: errorText(error) }))
          })
        }
        // Native permission surfaces re-read the complete catalog on the Host
        // notification; keep both group dialogs aligned when a preset appears or
        // disappears without remounting them.
        const stop = typeof ctx.remote.$on === 'function'
          ? ctx.remote.$on('permission-presets/catalog-changed', load)
          : undefined
        load()
        return () => {
          alive = false
          if (typeof stop === 'function') stop()
        }
      }, [ctx])
      return state
    }

    // Keep the Host's machine id separate from the label. The presentation rules
    // mirror @deepseek-ai/dsh-client-ui-permission-presets: built-in ids use the
    // same product labels as the normal session picker, while a host-configured
    // name is preserved verbatim. A kebab-case value without a host label gets
    // the same Title Case fallback as that package. The submitted value is always
    // row.value, never this label.
    const BUILTIN_PERMISSION_LABELS = {
      'read-only': 'permission.readOnly',
      'workspace-write': 'permission.workspaceWrite',
      'danger-full-access': 'permission.fullAccess',
    }
    const BUILTIN_PERMISSION_NAMES = {
      'read-only': 'Read Only',
      'workspace-write': 'Workspace Write',
      'danger-full-access': 'Full access',
    }

    function permissionDisplayName(ctx, value, name) {
      if (value === 'auto') return textFor(ctx, 'permission.auto')
      const key = BUILTIN_PERMISSION_LABELS[value]
      if (key && (name === value || name === BUILTIN_PERMISSION_NAMES[value])) return textFor(ctx, key)
      const raw = typeof name === 'string' && name ? name : String(value ?? '')
      if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(raw)) {
        return raw.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
      }
      return raw
    }

    function permissionOptions(ctx, permissions) {
      return (permissions?.options ?? []).map(row => ({
        ...row,
        label: permissionDisplayName(ctx, row.value, row.name),
      }))
    }

    function permissionLabel(ctx, permissions, value) {
      if (!value) return ''
      const row = permissionOptions(ctx, permissions).find(option => option.value === value)
      return row ? row.label : value
    }

    function permissionDefaultLabel(ctx, permissions) {
      const value = permissions?.defaultPreset
      if (!value) return textFor(ctx, 'member.permissionDefault')
      return textFor(ctx, 'member.permissionInherit', { name: permissionLabel(ctx, permissions, value) })
    }

    // A choice the person should be able to click, with free text left to the row
    // that needs it. Select boxes hide the options until opened.
    function ChoiceRow(props) {
      const { label, options, value, disabled, onPick } = props
      return h('div', { className: 'gc-choice-field' },
        label ? h('p', { className: 'gc-field-label' }, label) : null,
        h('div', { className: 'gc-choices' }, options.map(option => h('button', {
          key: option.value, type: 'button',
          className: 'gc-button' + (option.value === value ? ' gc-active' : ''),
          disabled,
          'aria-pressed': option.value === value,
          title: option.description,
          onClick: () => onPick(option.value),
        }, option.name))),
      )
    }

    function agoLabel(at) {
      if (!Number.isFinite(at)) return ''
      const minutes = Math.max(0, Math.round((Date.now() - at) / 60000))
      if (minutes < 60) return `${minutes} 分钟`
      const hours = Math.round(minutes / 60)
      return hours < 24 ? `${hours} 小时` : `${Math.round(hours / 24)} 天`
    }

    function durationLabel(ms, ctx) {
      const total = Math.max(0, Math.round(Number(ms) || 0))
      const seconds = Math.floor(total / 1000)
      if (seconds < 60) return textFor(ctx, 'duration.seconds', { seconds })
      const minutes = Math.floor(seconds / 60)
      if (minutes < 60) return textFor(ctx, 'duration.minutes', { minutes, seconds: seconds % 60 })
      const hours = Math.floor(minutes / 60)
      return textFor(ctx, 'duration.hours', { hours, minutes: minutes % 60 })
    }

    // Built-in IDs stay stable in command payloads. Keep an explicitly renamed preset verbatim.
    function presetLabel(ctx, id, rows) {
      const name = rows.find(row => row.id === id)?.name
      if (name && name !== id) return name
      return ['standard', 'ptc', 'minimal', 'cordis'].includes(id) ? textFor(ctx, `preset.${id}`) : id
    }

    function sessionSourceGroups(ctx, sessions, workspaces, channels, workspaceId, anchorId, direct, requireAnchor = true) {
      // The source list follows the sidebar: workspaces in sidebar order, session
      // order inside each workspace, and sidebar-外 sessions in a 更多会话 group.
      // Channel entries and technical sessions stay out; sessions that are already
      // a channel's member are selectable and labelled with their source.
      const anchors = new Set(anchorId ? [anchorId.toLowerCase()] : [])
      const memberSource = new Map()
      const reserved = new Set()
      for (const row of (channels?.rows ?? [])) {
        for (const anchorId of channelAnchorIds(row.id)) anchors.add(anchorId.toLowerCase())
        if (!row.channel) continue
        for (const member of row.channel.members) {
          const id = member.sessionId.toLowerCase()
          // A removed link releases the original session. Generated and forked members remain reserved.
          if (member.sessionDeletedAt || member.linked && (member.removedAt || row.channel.creationPending)) continue
          reserved.add(id)
          if (!memberSource.has(id)) memberSource.set(id, row.channel)
        }
        for (const fork of row.channel.memberForks ?? []) reserved.add(fork.sessionId.toLowerCase())
      }
      const archived = new Set(workspaces.archivedSessionIds)
      const listed = new Set(sessions.ids)
      const makeOption = sessionId => {
        const summary = sessions.byId[sessionId]
        if (!summary || summary.origin === 'subagent' || anchors.has(sessionId.toLowerCase())) return null
        if (direct) {
          const inbox = summary.projectionValues?.inbox ?? sessions.projectionsBySession?.[sessionId]?.values?.inbox
          if (!listed.has(sessionId) || archived.has(sessionId) || summary.blank || summary.running
            || summary.formatStatus === 'migration-required' || summary.projectionValues?.agentPreset === 'group-channel'
            || inbox?.['next-step']?.length || inbox?.['next-turn']?.length || reserved.has(sessionId.toLowerCase())) return null
        }
        const sourceChannel = memberSource.get(sessionId.toLowerCase())
        return {
          sessionId,
          title: summary.displayTitle || summary.title || sessionId,
          running: Boolean(summary.running),
          at: summary.updatedAt,
          fromChannel: sourceChannel ? sourceChannel.name : null,
        }
      }
      // Use the channel record's owning workspace, not the sidebar's selected workspace or a path label.
      const sourceWorkspaces = direct ? workspaces.items.filter(workspace => workspace.workspaceId === workspaceId
        && (!requireAnchor || workspace.sessionIds.includes(anchorId) && !archived.has(anchorId))) : workspaces.items
      const groups = sourceWorkspaces.map(workspace => ({
        key: workspace.workspaceId,
        name: workspace.title || workspace.path,
        path: workspace.path,
        options: (workspace.sessionIds ?? []).map(makeOption).filter(Boolean),
      }))
      if (!direct) {
        const outside = sessions.ids.filter(id => !workspaces.items.some(workspace => (workspace.sessionIds ?? []).includes(id)))
          .map(makeOption).filter(Boolean)
        if (outside.length) groups.push({ key: 'more', name: textFor(ctx, 'source.more'), options: outside })
      }
      return groups
    }

    // Keep the comparison and the live row explanation in sync. Source choices are
    // not preset IDs: a custom preset named "link" must still use its own metadata.
    function roleHelp(ctx, presets, value) {
      const t = key => textFor(ctx, key)
      const source = value === ':link' || value === ':fork'
      const row = presets.find(item => item.id === value)
      const known = ['standard', 'ptc', 'minimal', 'cordis', 'group-member'].includes(value)
      const kind = !value ? 'temp' : source ? value.slice(1) : known ? value : 'custom'
      const name = !value ? t('guide.tempLabel') : source ? t('draft.' + kind) : presetLabel(ctx, value, presets)
      return { name, info: kind === 'custom' ? (row?.description || t('guide.custom')) : t('guide.' + kind),
        example: kind === 'custom' ? '' : t(`guide.${kind}Ex`) }
    }

    function RoleGuide({ ctx, presets }) {
      const group = (heading, values) => h('section', null,
        h('h4', null, textFor(ctx, heading)), h('dl', null, values.map(value => {
          const { name, info, example } = roleHelp(ctx, presets, value)
          return h('div', { key: value }, h('dt', null, name), h('dd', null, info),
            example && h('dd', { className: 'gc-guide-example' }, textFor(ctx, 'guide.example'), example))
        })))
      return h('details', { className: 'gc-role-guide' }, h('summary', null, textFor(ctx, 'guide.title')),
        h('p', null, textFor(ctx, 'guide.start')), h('p', null, textFor(ctx, 'guide.axes')),
        group('guide.new', ['', ...presets.map(row => row.id)]), group('guide.history', [':link', ':fork']))
    }

    function MemberDraft(props) {
      const { member, index, presets, models, permissions, leader, canRemove, onChange, onRemove, onLeader } = props
      const compact = props.compact === true
      const t = key => textFor(props.ctx, 'create.' + key)
      const memberLabel = `${props.newOnly ? '成员' : t('member')} ${index + 1}`
      const fromSession = member.kind === 'link' || member.kind === 'fork'
      const sources = member.kind === 'link' ? props.linkGroups : props.forkGroups
      const roleValue = fromSession ? `:${member.kind}` : member.preset || ''
      const roleNoteId = React.useId()
      const help = roleHelp(props.ctx, presets, roleValue)
      const modelIndex = models.findIndex(row => row.provider === member.provider && row.id === member.model)
      const model = modelIndex >= 0 ? models[modelIndex] : undefined
      const effort = member.reasoningEffort ?? model?.defaultEffort ?? ''
      const permissionRows = permissionOptions(props.ctx, permissions)
      const stalePermission = Boolean(member.permissionPreset)
        && !permissionRows.some(row => row.value === member.permissionPreset)
      const summary = compact && [
        fromSession && (member.kind === 'link' ? t('link') : textFor(props.ctx, 'draft.forkHint')),
        !fromSession && !member.preset && !props.loadingRoster && !models.length && t('noModel'),
        member.reasoningEffort && `${textFor(props.ctx, 'member.effort')}：${model?.efforts?.find(row => row.id === member.reasoningEffort)?.name || member.reasoningEffort}`,
        member.permissionPreset && (stalePermission ? textFor(props.ctx, 'member.permissionStale', { value: member.permissionPreset })
          : `${textFor(props.ctx, 'member.permission')}：${permissionLabel(props.ctx, permissions, member.permissionPreset)}`),
      ].filter(Boolean).join(' · ')
      const labelField = (key, control) => h('label', { className: 'gc-draft-field' },
        h('span', { className: 'gc-field-label' }, textFor(props.ctx, key)), control)
      return h('fieldset', { className: 'gc-member-form' + (compact ? ' gc-draft-compact' : ''), disabled: props.locked, style: { minWidth: 0 }, 'aria-label': memberLabel },
        labelField(fromSession ? 'draft.aliasLabel' : 'draft.nameLabel', h('input', {
          className: 'gc-input', value: member.name, maxLength: props.nameLimit ?? 64,
          'data-gc-initial-focus': props.newOnly ? '' : undefined,
          placeholder: fromSession ? textFor(props.ctx, 'source.directName') : memberLabel,
          onChange: event => onChange({ ...member, name: event.target.value }),
        })),
        labelField(props.newOnly ? 'source.role' : 'draft.roleLabel', h('select', {
          className: 'gc-select', value: roleValue, 'aria-describedby': compact && !summary ? undefined : roleNoteId,
          disabled: props.loadingRoster,
          title: textFor(props.ctx, props.newOnly ? 'source.role' : 'draft.roleLabel'),
          onChange: event => {
            const value = event.target.value
            if (value === ':link' || value === ':fork') onChange({ kind: value.slice(1), name: '', sourceSessionId: '' })
            else onChange({ name: props.newOnly ? member.name : member.name || memberLabel, preset: value || undefined,
              permissionPreset: fromSession ? undefined : member.permissionPreset })
          },
        }, [h('option', { key: 'model', value: '' }, textFor(props.ctx, 'guide.tempLabel')),
          ...(props.newOnly ? [] : ['link', 'fork']).map(kind => h('option', { key: ':' + kind, value: ':' + kind }, textFor(props.ctx, `draft.${kind}`))),
          ...presets.map(row => h('option', { key: row.id, value: row.id }, presetLabel(props.ctx, row.id, presets)))])),
        fromSession && labelField(member.kind === 'link' ? 'draft.linkLabel' : 'draft.forkLabel', h('select', {
          className: 'gc-select', value: member.sourceSessionId || '',
          disabled: props.locked || props.loadingSources,
          onChange: event => onChange({ ...member, sourceSessionId: event.target.value }),
        }, h('option', { value: '' }, textFor(props.ctx, props.loadingSources ? 'draft.loadingSources' : sources.some(g => g.options.length) ? 'draft.source' : 'draft.noSource')),
        member.sourceSessionId && !sources.some(g => g.options.some(o => o.sessionId === member.sourceSessionId))
          ? h('option', { value: member.sourceSessionId, disabled: true }, textFor(props.ctx, 'draft.previousSource', { name: props.sourceTitle || member.sourceSessionId })) : null,
        sources.filter(g => g.options.length).map(g => h('optgroup', { key: g.key, label: g.name }, g.options.map(o => h('option', {
          key: o.sessionId, value: o.sessionId, disabled: props.taken.has(o.sessionId), title: o.sessionId,
        }, [o.title, o.fromChannel].filter(Boolean).join(' · '))))))),
        !fromSession && (!compact || !member.preset) && labelField('member.model', h('select', {
          className: 'gc-select', disabled: Boolean(member.preset),
          value: modelIndex < 0 ? '' : String(modelIndex),
          title: props.newOnly ? '执行模型' : textFor(props.ctx, 'member.model'),
          onChange: event => {
            const picked = event.target.value === '' ? undefined : models[Number(event.target.value)]
            onChange({ ...member, preset: undefined, provider: picked?.provider, model: picked?.id, reasoningEffort: undefined })
          },
        }, [h('option', { key: 'none', value: '' }, member.preset ? textFor(props.ctx, 'member.roleModel') : props.newOnly ? '选择临时模型' : t('model')), ...models.map((row, modelAt) => h('option', {
          key: `${row.provider}/${row.id}`,
          value: String(modelAt),
        }, `${row.providerName || row.provider} / ${row.name || row.id}`))])),
        !fromSession && !compact && labelField('member.effort', h('select', {
          className: 'gc-select', disabled: !model,
          value: effort, title: props.newOnly ? model ? '推理等级' : '推理等级由角色决定' : textFor(props.ctx, model ? 'member.effort' : 'member.roleModel'),
          onChange: event => onChange({ ...member, reasoningEffort: event.target.value || undefined }),
        }, [h('option', { key: 'default', value: '' }, props.newOnly ? '跟随模型默认' : t('defaultEffort')), ...(model?.efforts ?? []).map(row => h('option', {
          key: row.id, value: row.id,
        }, row.name || row.id))])),
        !fromSession && !compact && labelField('member.permission', h('select', {
          className: 'gc-select', value: member.permissionPreset ?? '',
          title: props.newOnly ? '权限等级' : textFor(props.ctx, 'member.permission'), disabled: !permissionRows.length && (props.newOnly || !stalePermission),
          onChange: event => onChange({ ...member, permissionPreset: event.target.value || undefined }),
        }, [
          h('option', { key: 'default', value: '' }, permissionDefaultLabel(props.ctx, permissions)),
          ...(stalePermission ? [h('option', {
            key: 'stale', value: member.permissionPreset, disabled: true,
          }, textFor(props.ctx, 'member.permissionStale', { value: member.permissionPreset }))] : []),
          ...permissionRows.map(row => h('option', {
            key: row.value, value: row.value, title: row.description,
          }, row.label)),
        ])),
        !props.newOnly && h('div', { className: 'gc-row', style: { margin: 0 } },
          h('label', { className: 'gc-small', title: t('makeLead') },
            h('input', { type: 'radio', name: 'gc-leader', checked: leader, onChange: onLeader }), ' ' + t('lead')),
          h('button', { type: 'button', className: 'gc-button', disabled: !canRemove, onClick: onRemove, title: t('remove'),
            'aria-label': `${t('remove')} · ${member.name || memberLabel}` }, '−'),
        ),
        compact ? summary && h('div', { id: roleNoteId, className: 'gc-draft-summary' }, summary) : h('div', { id: roleNoteId, className: 'gc-role-note', 'aria-live': 'polite' },
          h('strong', null, help.name), h('p', null, help.info),
          help.example && h('p', { className: 'gc-guide-example' }, textFor(props.ctx, 'guide.example'), help.example)),
      )
    }

    const ADD_WORKSPACE = '__add-workspace__'

    function WorkspaceDirectory({ ctx, startPath, busy, onAdd, onCancel }) {
      const [path, setPath] = React.useState(startPath || '')
      const [directory, setDirectory] = React.useState()
      const [listing, setListing] = React.useState(null)
      const input = React.useRef(null)
      React.useEffect(() => { input.current?.focus() }, [])
      React.useEffect(() => {
        const controller = new AbortController()
        ctx.uiWorkspace.listDirectory(directory ?? (startPath || undefined), controller.signal).then(result => {
          if (controller.signal.aborted) return
          setListing(result)
          setPath(current => current === (directory ?? startPath ?? '') ? result.path : current)
        }).catch(() => {
          if (!controller.signal.aborted) setListing(null)
        })
        return () => controller.abort()
      }, [ctx, directory, startPath])
      const navigate = target => {
        setPath(target)
        setDirectory(target)
      }
      const parent = listing?.crumbs.at(-2)
      return h('section', { className: 'gc-workspace-directory', 'aria-label': '选择工作区路径' },
        h('label', { className: 'gc-stack' }, '工作区路径',
          h('input', {
            ref: input, className: 'gc-input', value: path, disabled: busy, placeholder: '输入或粘贴完整的目录路径',
            onChange: event => setPath(event.target.value),
            onKeyDown: event => {
              if (event.key !== 'Enter' || !path.trim() || event.nativeEvent.isComposing) return
              event.preventDefault()
              navigate(path.trim())
            },
          })),
        listing ? h('div', { className: 'gc-workspace-directory-list', 'aria-label': '目录列表' },
          parent ? h('button', { className: 'gc-link', type: 'button', onClick: () => navigate(parent.path), disabled: busy },
            '↑ 上一级') : null,
          listing.entries.filter(entry => !entry.hidden).map(entry => h('button', {
            className: 'gc-link', type: 'button', key: entry.path, title: entry.path, disabled: busy,
            onClick: () => navigate(entry.path),
          }, entry.name)),
        ) : null,
        h('div', { className: 'gc-modal-actions' },
          h('button', { className: 'gc-button', type: 'button', disabled: busy, onClick: onCancel }, '取消添加'),
          h('button', {
            className: 'gc-button gc-primary', type: 'button', disabled: busy || !path.trim(),
            onClick: () => { void onAdd(path.trim()) },
          }, '选择此路径'),
        ),
      )
    }

    function NewGroupDialog(props) {
      const { ctx, onClose, onCreated } = props
      const t = (key, params) => textFor(ctx, 'create.' + key, params)
      const roster = usePresetRoster(ctx)
      const defaultPreset = (roster.presets.find(row => row.id === 'standard') ?? roster.presets[0])?.id
      const permissions = usePermissionPresets(ctx)
      const sessions = props.useSessions(value => value)
      const workspaceState = props.useWorkspaces(value => value)
      const [name, setName] = React.useState('')
      const [channelMode, setChannelMode] = React.useState('ask')
      const [instructions, setInstructions] = React.useState('')
      const [advanced, setAdvanced] = React.useState(false)
      const [members, setMembers] = React.useState(() => [{ name: t('lead') }])
      const addMember = () => setMembers(current => {
        const used = new Set(current.map(member => member.name.trim().toLocaleLowerCase()))
        const base = t('member')
        let number = current.length + 1
        while (used.has(`${base} ${number}`.toLocaleLowerCase())) number++
        return [...current, { name: `${base} ${number}`, preset: defaultPreset }]
      })
      const needsSources = members.some(member => member.kind)
      const channels = useChannels(ctx, sessions, workspaceState, needsSources)
      const [leaderIndex, setLeaderIndex] = React.useState(0)
      const [workspaceId, setWorkspaceId] = React.useState('')
      const [chooseDirectory, setChooseDirectory] = React.useState(false)
      const [workspaceBusy, setWorkspaceBusy] = React.useState(false)
      const [workspaceError, setWorkspaceError] = React.useState('')
      const [pendingAnchor, setPendingAnchor] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState('')
      const sectionRef = React.useRef(null)
      useModalBehaviour(sectionRef, () => {
        if (chooseDirectory) setChooseDirectory(false)
        else onClose()
      }, busy || workspaceBusy)

      React.useEffect(() => {
        if (!roster.loading && defaultPreset) {
          setMembers(current => current.map((member, index) => index === 0 && !member.kind && !member.preset && !member.model
            ? { ...member, preset: defaultPreset }
            : member))
        }
      }, [roster.loading, defaultPreset])

      React.useEffect(() => {
        if (!workspaceId && workspaceState.items.length) {
          setWorkspaceId(chooseWorkspace(sessions, workspaceState)?.workspaceId || '')
        }
      }, [workspaceId, sessions.ids.join('|'), workspaceState.items])

      const workspace = workspaceState.items.find(item => item.workspaceId === workspaceId)
      const groupsFor = direct => sessionSourceGroups(ctx, sessions, workspaceState, channels, workspaceId, pendingAnchor?.sessionId, direct, false)
      const linkGroups = needsSources && !channels.loading ? groupsFor(true) : []
      const forkGroups = needsSources && !channels.loading ? groupsFor(false) : []
      const selectWorkspace = id => {
        if (id !== workspaceId) setMembers(current => current.map(member => member.kind ? { ...member, sourceSessionId: '' } : member))
        setWorkspaceId(id)
        setPendingAnchor(null)
        setWorkspaceError('')
        setChooseDirectory(false)
      }
      const adoptWorkspace = async path => {
        setWorkspaceBusy(true)
        setWorkspaceError('')
        try {
          const registered = await ctx.workspaces.create({ path })
          selectWorkspace(registered.workspaceId)
        } catch (reason) {
          setWorkspaceError(errorText(reason))
          setChooseDirectory(true)
        } finally {
          setWorkspaceBusy(false)
        }
      }
      const addWorkspace = async () => {
        const picker = globalThis.__DSH_DIRECTORY_PICKER__
        setWorkspaceError('')
        if (!picker) {
          setChooseDirectory(true)
          return
        }
        setWorkspaceBusy(true)
        try {
          const path = await picker.pick()
          if (path) await adoptWorkspace(path)
        } catch (reason) {
          setWorkspaceError(errorText(reason))
          setChooseDirectory(true)
        } finally {
          setWorkspaceBusy(false)
        }
      }

      const create = async () => {
        if (busy || workspaceBusy) return
        setBusy(true)
        setError('')
        try {
          if (!name.trim()) throw new Error(t('needName'))
          if (roster.loading && members.some(m => !m.kind)) throw new Error(t('loading'))
          if (!members.length) throw new Error('至少添加一位成员')
          if (!workspaceId || !workspaceState.items.some(workspace => workspace.workspaceId === workspaceId)) {
            throw new Error(t('needWorkspace'))
          }
          // Only replay an identical draft to the same anchor if the Host claimed a source before a reply was lost.
          const draftKey = JSON.stringify([workspaceId, name.trim(), channelMode, instructions.trim(), leaderIndex, members])
          const retry = pendingAnchor?.submitted === draftKey
          const names = new Set(), selectedIds = new Set()
          const drafts = members.map((member, index) => {
            const memberName = member.name.trim()
            if (memberName) {
              if (names.has(memberName.toLocaleLowerCase())) throw new Error(t('duplicateName', { name: memberName }))
              names.add(memberName.toLocaleLowerCase())
            }
            if (member.kind) {
              const groups = member.kind === 'link' ? linkGroups : forkGroups
              if (!member.sourceSessionId || (!retry && !groups.some(g => g.options.some(o => o.sessionId === member.sourceSessionId)))) {
                throw new Error(textFor(ctx, 'draft.invalidSource', { number: index + 1 }))
              }
              if (selectedIds.has(member.sourceSessionId)) throw new Error(textFor(ctx, 'draft.duplicate'))
              selectedIds.add(member.sourceSessionId)
              return { kind: member.kind, sourceSessionId: member.sourceSessionId, ...(memberName ? { name: memberName } : {}) }
            }
            if (!memberName) throw new Error(t('needMember', { number: index + 1 }))
            if (!member.preset && !(member.provider && member.model)) throw new Error(t('needModel', { name: memberName }))
            if (!retry && member.permissionPreset && !permissions.loading && !permissions.error
              && !permissions.options.some(row => row.value === member.permissionPreset)) {
              setAdvanced(true)
              throw new Error(`${memberName} · ${textFor(ctx, 'member.permissionStale', { value: member.permissionPreset })}`)
            }
            return { name: memberName,
              ...(member.preset ? { preset: member.preset } : {}),
              ...(member.provider && member.model ? { provider: member.provider, model: member.model } : {}),
              ...(member.reasoningEffort ? { reasoningEffort: member.reasoningEffort } : {}),
              ...(member.permissionPreset ? { permissionPreset: member.permissionPreset } : {}),
            }
          })

          const leader = members[leaderIndex]
          if (!leader) throw new Error('请选择一位组长')

          let anchor = pendingAnchor
          if (!anchor) {
            anchor = { id: crypto.randomUUID(), sessionId: '' }
            anchor.sessionId = `session-${anchor.id}`
            setPendingAnchor(anchor)
          }
          if (!anchor.created) {
            const created = await ctx.sessions.create({ workspaceId, sessionId: anchor.sessionId, agentPreset: 'group-channel' })
            const createdId = typeof created === 'string' ? created : created?.sessionId
            if (createdId !== anchor.sessionId) throw new Error('DSH 返回了不同的频道会话标识')
            anchor = { ...anchor, created: true }
            setPendingAnchor(anchor)
          }

          setPendingAnchor({ ...anchor, submitted: draftKey })
          await runCommand(ctx, anchor.sessionId, {
            op: 'create',
            id: anchor.id,
            sessionId: anchor.sessionId,
            name: name.trim(),
            mode: channelMode,
            instructions: instructions.trim(),
            leaderIndex,
            members: drafts,
          })
          await ctx.sessions.refresh()
          appStore.update({ selectedChannelId: anchor.id, jumpMessageId: '', refreshToken: appStore.snapshot.refreshToken + 1 })
          onCreated(anchor.id, anchor.sessionId)
        } catch (reason) {
          setError(errorText(reason))
        } finally {
          setBusy(false)
        }
      }

      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget && !busy && !workspaceBusy) onClose() },
      }, h('section', {
        className: 'gc-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'gc-new-title',
        ref: sectionRef,
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-new-title' }, t('title')),
        ),
        h('section', { className: 'gc-modal-section gc-create-info', 'aria-label': t('info') },
          h('label', { className: 'gc-stack' }, t('channel'), h('input', {
            className: 'gc-input', value: name, maxLength: 80, placeholder: t('example'), disabled: busy || workspaceBusy,
            onChange: event => setName(event.target.value),
          })),
          h('label', { className: 'gc-stack' }, t('workspace'),
            h('select', {
              className: 'gc-select gc-workspace-choice', 'aria-label': t('workspace'), value: workspaceId, disabled: busy || workspaceBusy,
              onChange: event => {
                if (event.target.value === ADD_WORKSPACE) {
                  event.target.value = workspaceId
                  void addWorkspace()
                } else selectWorkspace(event.target.value)
              },
            },
            h('option', { value: ADD_WORKSPACE }, t('addWorkspace')),
            !workspaceId ? h('option', { value: '', disabled: true }, t('chooseWorkspace')) : null,
            workspaceState.items.map(item => h('option', { key: item.workspaceId, value: item.workspaceId, title: item.path },
              workspaceState.items.some(other => other.workspaceId !== item.workspaceId && other.title === item.title)
                ? [item.title, item.path].filter(Boolean).join(' · ') : item.title || item.path,
            )))),
          workspace?.path ? h('div', { className: 'gc-small gc-workspace-path' }, workspace.path) : null,
          chooseDirectory ? h(WorkspaceDirectory, {
            ctx, startPath: workspace?.path, busy: workspaceBusy, onAdd: adoptWorkspace,
            onCancel: () => { setChooseDirectory(false); setWorkspaceError('') },
          }) : null,
          workspaceError ? h('p', { className: 'gc-error', role: 'alert' }, workspaceError) : null,
          workspaceState.state === 'error' ? h('p', { className: 'gc-error' }, workspaceState.error?.message || t('workspaceError')) : null,
          roster.loading ? h('p', { className: 'gc-small' }, t('loading')) : null,
          roster.error ? h('p', { className: 'gc-error' }, t('catalogError', { error: roster.error })) : null,
        ),
        h('div', { className: 'gc-create-options' },
          h('button', { className: 'gc-button', type: 'button', 'aria-expanded': advanced, disabled: busy || workspaceBusy,
            onClick: () => setAdvanced(value => !value) }, h('span', { 'aria-hidden': true }, advanced ? '▾ ' : '▸ '), t('advanced')),
          h('span', { className: 'gc-small' }, [instructions.trim() && t('written'), channelMode === 'auto' && t('auto')].filter(Boolean).join(' · ') || t('advancedHint')),
        ),
        advanced && h('section', { className: 'gc-modal-section', 'aria-label': t('advanced') },
          h('label', { className: 'gc-stack' }, t('instructions'), h('textarea', {
            className: 'gc-input', rows: 3, maxLength: 8000, value: instructions, disabled: busy || workspaceBusy,
            placeholder: t('placeholder'), onChange: event => setInstructions(event.target.value),
          })),
          h(ChoiceRow, {
            label: t('mode'), value: channelMode, disabled: busy || workspaceBusy, onPick: setChannelMode,
            options: [
              { value: 'ask', name: t('ask') },
              { value: 'auto', name: t('auto'), description: t('autoHint') },
            ],
          }),
          channelMode === 'auto' && h('p', { className: 'gc-small' }, t('autoHint')),
          permissions.error && h('p', { className: 'gc-error', role: 'alert' }, t('permissionError', { error: permissions.error })),
          h(RoleGuide, { ctx, presets: roster.presets }),
        ),
        h('section', { className: 'gc-modal-section', 'aria-label': t('members') },
          h('div', { className: 'gc-create-roster' },
            h('strong', null, t('members')),
            h('button', {
              className: 'gc-button', type: 'button', disabled: busy || workspaceBusy || roster.loading, onClick: addMember,
            }, t('add')),
          ),
          members.map((member, index) => h(MemberDraft, {
            key: index,
            ctx, compact: !advanced, loadingRoster: roster.loading,
            member,
            index,
            presets: roster.presets,
            models: roster.models,
            permissions,
            leader: leaderIndex === index,
            linkGroups, forkGroups,
            locked: busy || workspaceBusy, loadingSources: channels.loading,
            sourceTitle: sessions.byId[member.sourceSessionId]?.displayTitle,
            taken: new Set(members.filter((_, i) => i !== index).map(row => row.sourceSessionId).filter(Boolean)),
            canRemove: !busy && members.length > 1,
            onChange: value => setMembers(current => current.map((row, at) => at === index ? value : row)),
            onRemove: () => {
              setMembers(current => current.filter((_, at) => at !== index))
              setLeaderIndex(current => current > index ? current - 1 : current === index ? 0 : current)
            },
            onLeader: () => setLeaderIndex(index),
          })),
        ),
        pendingAnchor?.created ? h('p', { className: 'gc-small' }, t('pending')) : null,
        error ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
        h('div', { className: 'gc-modal-actions' },
          h('button', { className: 'gc-button', type: 'button', disabled: busy || workspaceBusy, onClick: onClose }, textFor(ctx, 'channel.cancel')),
          h('button', {
            className: 'gc-button gc-primary', type: 'button', disabled: busy || workspaceBusy || chooseDirectory || (roster.loading && members.some(m => !m.kind)) || (needsSources && channels.loading) || !workspaceId,
            onClick: create,
          }, t(busy ? 'busy' : pendingAnchor?.created ? 'retry' : 'commit')),
        ),
      )))
    }

    // The rc.5 HOC passes the owner's Tooltip and button inside renderer boundaries.
    // Preserve each wrapper, including other layers' siblings and the native shortcut.
    function decorateNewSession(child, openMenu, expanded) {
      if (!React.isValidElement(child)) return child
      if (child.type === 'button' && typeof child.props.onClick === 'function') {
        return React.cloneElement(child, {
          onClick: event => openMenu(event, child.props.onClick),
          'aria-label': '新建会话或小组',
          'aria-haspopup': 'menu',
          'aria-expanded': expanded,
          'aria-controls': expanded ? 'gc-new-session-menu' : undefined,
        })
      }
      const inner = decorateNewSession(child.props.children, openMenu, expanded)
      return inner === child.props.children ? child : React.cloneElement(child, {}, inner)
    }

    function NativeNewSession(props) {
      const [menu, setMenu] = React.useState(null)
      const [dialog, setDialog] = React.useState(false)
      const menuElement = React.useRef(null)
      const button = React.useRef(null)
      const nativeAction = React.useRef(null)

      React.useEffect(() => {
        if (!menu) return undefined
        const dismiss = event => {
          if (event.type === 'pointerdown' && !button.current?.contains(event.target)
            && !menuElement.current?.contains(event.target)) setMenu(null)
        }
        document.addEventListener('pointerdown', dismiss)
        return () => document.removeEventListener('pointerdown', dismiss)
      }, [menu])

      React.useEffect(() => {
        if (menu) menuElement.current?.querySelector('[role="menuitem"]')?.focus()
      }, [menu])

      const openMenu = (event, action) => {
        const bounds = event.currentTarget.getBoundingClientRect()
        event.preventDefault()
        event.stopPropagation()
        button.current = event.currentTarget
        nativeAction.current = action
        setMenu(menu ? null : { left: Math.max(8, bounds.left), top: Math.max(8, bounds.bottom + 5) })
      }
      const created = () => {
        setDialog(false)
        props.ctx.layout.selectPanel(PANEL)
      }
      const createSession = () => {
        setMenu(null)
        nativeAction.current?.()
      }

      return h(React.Fragment, null,
        decorateNewSession(props.children, openMenu, Boolean(menu)),
        menu ? modal(h('div', {
          id: 'gc-new-session-menu',
          className: 'gc-new-menu',
          role: 'menu',
          'data-gc-menu': true,
          ref: menuElement,
          style: menu,
          onKeyDown: event => {
            if (event.key === 'Escape') {
              event.preventDefault()
              setMenu(null)
              button.current?.focus()
              return
            }
            if (event.key === 'Tab') {
              setMenu(null)
              return
            }
            const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')]
            const selected = items.indexOf(document.activeElement)
            let next = -1
            if (event.key === 'Home') next = 0
            else if (event.key === 'End') next = items.length - 1
            else if (event.key === 'ArrowDown') next = (selected + 1 + items.length) % items.length
            else if (event.key === 'ArrowUp') next = (selected - 1 + items.length) % items.length
            if (next >= 0) {
              event.preventDefault()
              items[next]?.focus()
            }
          },
        },
          h('button', {
            type: 'button', role: 'menuitem', className: 'gc-link',
            onClick: createSession,
          }, '新建会话'),
          h('button', {
            type: 'button', role: 'menuitem', className: 'gc-link',
            onClick: () => { setMenu(null); setDialog(true) },
          }, '新建小组'),
        )) : null,
        dialog ? h(NewGroupDialog, {
          ...props,
          ctx: props.ctx,
          onClose: () => setDialog(false),
          onCreated: created,
        }) : null,
      )
    }

   function statusLabel(status) {
      return ({
        queued: '排队中', delivering: '执行中', waiting: '等待答复', paused: '待续',
        processing: '处理中', requeued: '已重新排队', interrupted: '已中断', yielded: '等待子任务',
        running: '讨论进行中', pending: '未开始轮次',
        completed: '已完成', done: '已完成', delegated: '已转交', cancelled: '已取消',
      })[status] || status || '未知'
    }

    // Attention order for the docked bar: a task waiting on the user first, then
    // an interrupted task, then live execution, then the queue.
    const ACTIVE_STATUS = ['waiting', 'paused', 'delivering', 'queued']
    const CLOSED_STATUS = ['done', 'delegated', 'cancelled', 'completed']
    const toolLabel = {
      channel_result: '提交结果', channel_ask: '向用户提问', channel_assign: '转交子任务', channel_discuss: '启动双人讨论',
    }

    function statusTone(status) {
      return ({
        queued: 'var(--dsw-alias-label-tertiary)',
        delivering: 'var(--dsw-alias-state-business-primary)',
        waiting: 'var(--dsw-alias-state-warn-primary)',
        paused: 'var(--dsw-alias-state-warn-primary)',
        done: 'var(--dsw-alias-state-success-primary)',
        delegated: 'var(--dsw-alias-label-tertiary)',
        cancelled: 'var(--dsw-alias-state-error-primary)',
      })[status] ?? 'var(--dsw-alias-border-l2)'
    }

    function memberOf(channel, id) {
      return (channel.members ?? []).find(row => row.id === id)
    }

    function activeMembers(channel) {
      return (channel.members ?? []).filter(member => !member.removedAt)
    }

    function messageOf(channel, id) {
      return id ? (channel.messages ?? []).find(row => row.id === id) : undefined
    }

    function timelineOf(channel) {
      const messages = channel?.messages ?? []
      const rootsBySource = new Map()
      const childBySource = new Map()
      const planned = []
      for (const row of channel?.tasks ?? []) {
        if (!childBySource.has(row.sourceId)) childBySource.set(row.sourceId, row)
        if (!row.parentId) {
          const roots = rootsBySource.get(row.sourceId) ?? []
          roots.push(row)
          rootsBySource.set(row.sourceId, roots)
        } else if (row.kind === 'execution' || row.kind === 'report' || row.replyDiscussionId) {
          planned.push(row)
        }
      }
      const sourceById = new Map(messages.map(row => [row.id, row]))
      const notices = planned.filter(row => sourceById.get(row.sourceId)?.kind !== 'assignment').map(row => ({
        id: 'planned-' + row.id, kind: 'assignment', author: row.assignedBy, to: row.memberId,
        taskId: row.id, text: row.instruction || row.goal, at: row.at ?? sourceById.get(row.sourceId)?.at,
        replyTo: row.requestId, planned: true, report: row.kind === 'report' || Boolean(row.replyDiscussionId),
      }))
      const rows = [...messages, ...notices].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
      return { rows, rootsBySource, childBySource }
    }

    // Channel records append to messages, including entries that share a timestamp.
    // Ignore synthetic timeline rows: a task-tree refresh is not a new message.
    function readCursorKey(row) {
      return 'dsh.group-channel.read.v1:' + JSON.stringify([row.workspaceId, row.channel.id, row.channel.sessionId])
    }

    function messageCursor(messages) {
      return { offset: messages.length, id: messages.at(-1)?.id ?? null }
    }

    function nextReadCursor(messages, previous, verified) {
      const cursor = messageCursor(messages)
      // A restored backup may have lost the last read message. Rebase only
      // after actually reaching the bottom of a readable, non-cached channel.
      if (previous?.offset > cursor.offset && (!verified || messages.some(m => m.id === previous.id))) return null
      if (previous?.offset === cursor.offset && previous.id === cursor.id) return null
      return cursor
    }

    function unreadMessages(messages, cursor) {
      if (!cursor || !Number.isSafeInteger(cursor.offset) || cursor.offset < 0) return 0
      let start = cursor.offset
      if (start && messages[start - 1]?.id !== cursor.id) {
        const located = messages.findIndex(message => message.id === cursor.id)
        if (located < 0) return 0 // Restored or older snapshot; do not replay its entire history.
        start = located + 1
      }
      let count = 0
      for (let i = start; i < messages.length; i++) if (messages[i].author?.kind !== 'user') count++
      return count
    }

    function awaitingReplies(channel) {
      const questions = new Set()
      for (const task of channel.tasks) {
        const id = task.pendingQuestionId ?? task.questionId
        if (task.status === 'waiting' && id && task.answeredQuestionId !== id) questions.add(id)
      }
      if (!questions.size) return 0
      return channel.messages.reduce((n, m) => n + Number(questions.has(m.id) && !m.closedByTransfer && !m.closedByDeletion), 0)
    }

    function nearLatest({ clientHeight, clientWidth, scrollHeight, scrollTop }) {
      return clientHeight > 0 && clientWidth > 0 && scrollHeight - scrollTop - clientHeight <= 4
    }

    function canMarkRead({ visible, foreground, atEnd, blocked, focused }) {
      return visible && foreground && atEnd && !blocked && focused
    }

    // Scroll offsets live only in this client lifetime. Persist only the per-entry
    // cursor, never names, message text, files, drafts or task instructions.
    const readingPositions = new Map()
    const readCursors = new Map()

    function setReadCursor(key, messages, verified = false) {
      const cursor = nextReadCursor(messages, readCursors.get(key), verified)
      if (!cursor) return false
      readCursors.set(key, cursor)
      try { window.localStorage.setItem(key, JSON.stringify(cursor)) } catch { /* memory only */ }
      return true
    }

    function useChannelReads(rows) {
      const [revision, update] = React.useReducer(n => n + 1, 0)
      React.useLayoutEffect(() => {
        let changed = false
        for (const row of rows) {
          if (!row.channel || row.offline || readCursors.has(readCursorKey(row))) continue
          const key = readCursorKey(row)
          let cursor
          try { cursor = JSON.parse(window.localStorage.getItem(key)) } catch { /* start from current history */ }
          if (Number.isSafeInteger(cursor?.offset) && cursor.offset >= 0
            && (cursor.offset === 0 ? cursor.id === null : typeof cursor.id === 'string')) readCursors.set(key, cursor)
          else setReadCursor(key, row.channel.messages)
          changed = true
        }
        if (changed) update()
      }, [rows])
      React.useEffect(() => {
        const sync = event => {
          if (!readCursors.has(event.key) || !event.newValue) return
          try {
            const next = JSON.parse(event.newValue)
            if (Number.isSafeInteger(next.offset) && next.offset > readCursors.get(event.key).offset && typeof next.id === 'string') {
              readCursors.set(event.key, next)
              update()
            }
          } catch { /* ignore unrelated or corrupt cursor data */ }
        }
        window.addEventListener('storage', sync)
        return () => window.removeEventListener('storage', sync)
      }, [])
      const counts = React.useMemo(() => {
        const result = new Map()
        for (const row of rows) if (row.channel) {
          const key = readCursorKey(row)
          result.set(key, { unread: unreadMessages(row.channel.messages, readCursors.get(key)), waiting: awaitingReplies(row.channel) })
        }
        return result
      }, [rows, revision])
      return { counts, update }
    }

    function dispatchLabel(channel, item, roots) {
      if (item.kind === 'assignment') {
        const recipient = memberOf(channel, item.to)?.name ?? '成员'
        if (item.transferFromTaskId) return '移交给 ' + recipient
        return item.report ? '由 ' + recipient + ' 汇报' : '交办给 ' + recipient
      }
      if (item.allMembers) return '@全体成员'
      if (!roots?.length) return ''
      if (roots.some(row => row.kind === 'request') && item.mentionIds?.length > 1) {
        return '安排讨论 · ' + item.mentionIds.map(id => memberOf(channel, id)?.name).filter(Boolean).join('、')
      }
      const names = roots.map(row => memberOf(channel, row.memberId)?.name).filter(Boolean)
      return names.length ? '交办给 ' + names.join('、') : ''
    }

    function timeLabel(at) {
      return Number.isFinite(at) ? new Date(at).toLocaleString('zh-CN', {
        month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      }) : ''
    }

    function statusSummary(tasks) {
      const counts = new Map()
      for (const task of tasks) counts.set(task.status, (counts.get(task.status) ?? 0) + 1)
      return ACTIVE_STATUS.filter(status => counts.get(status))
        .map(status => `${statusLabel(status)} ${counts.get(status)}`).join(' · ')
    }

    function buildTaskTree(channel) {
      const rows = channel?.tasks ?? []
      const known = new Set(rows.map(row => row.id))
      const byId = new Map()
      const aliases = new Map()
      for (const row of rows) {
        if (row.discussionId && row.kind !== 'discussion' && known.has(row.parentId)) {
          aliases.set(row.id, row.parentId)
        } else {
          byId.set(row.id, row)
        }
      }
      const parents = new Map()
      for (const row of byId.values()) {
        if (row.parentId !== row.id && byId.has(row.parentId)) parents.set(row.id, row.parentId)
      }

      // Keep older records with missing ancestors visible. A malformed legacy
      // cycle is cut at its first repeated node so the tree stays navigable.
      const checked = new Set()
      for (const id of byId.keys()) {
        const seen = new Set()
        let cursor = id
        while (cursor && !checked.has(cursor) && !seen.has(cursor)) {
          seen.add(cursor)
          cursor = parents.get(cursor)
        }
        if (seen.has(cursor)) parents.delete(cursor)
        for (const visited of seen) checked.add(visited)
      }

      const children = new Map()
      const roots = []
      const active = new Set()
      for (const row of byId.values()) {
        const parent = parents.get(row.id)
        if (parent) {
          if (!children.has(parent)) children.set(parent, [])
          children.get(parent).push(row)
        } else {
          roots.push(row)
        }
        if (!CLOSED_STATUS.includes(row.status)) {
          let cursor = row.id
          while (cursor && !active.has(cursor)) {
            active.add(cursor)
            cursor = parents.get(cursor)
          }
        }
      }

      return {
        byId, aliases, children, active,
        activeRoots: roots.filter(row => active.has(row.id)),
        archivedRoots: roots.filter(row => !active.has(row.id)),
        path(id) {
          const path = []
          for (let cursor = aliases.get(id) ?? id; byId.has(cursor); cursor = parents.get(cursor)) {
            path.unshift(cursor)
          }
          return path
        },
      }
    }

    function activeCount(channel) {
      return buildTaskTree(channel).activeRoots.length
    }

    function taskGoal(channel, task) {
      const discussions = (channel.discussions ?? []).filter(item => item.taskId === task.id)
      const title = task.kind === 'request'
        ? (task.goal || messageOf(channel, task.requestId)?.text)
        : (discussions.length === 1 ? discussions[0].topic : task.goal || task.instruction)
      return title?.trim() || messageOf(channel, task.requestId)?.text?.trim() || '未记录任务目标'
    }

    const taskKindLabels = { request: '用户需求', discussion: '讨论', submission: '提交任务', execution: '执行任务', report: '汇报任务' }

    function submissionProgress(tree, task) {
      const row = task.kind === 'submission' ? task
        : tree.children.get(task.id)?.find(child => child.kind === 'submission' && tree.active.has(child.id))
      if (!row) return ''
      const required = (tree.children.get(row.id) ?? []).filter(child => child.status !== 'delegated')
      if (!required.length) return ''
      const received = row.collected?.length ?? required.filter(child =>
        ['done', 'completed'].includes(child.status) && !tree.active.has(child.id)).length
      return '已收到 ' + received + '/' + required.length
    }

    const ALL_MEMBERS_MENTION = { id: 'all', name: '全体成员' }
    const ALL_MENTION_ALIASES = [{ id: 'all-short', name: '全员' }, { id: 'all-alt', name: '所有人' }]
    const MENTION_BEFORE = /[\s@,.:;!?，。；：！？、（(）)\p{Script=Han}]/u
    const MENTION_AFTER = /[\s@,.:;!?，。；：！？、）)]/u

    // Preview only: post() remains authoritative. Highlighting mentions anywhere
    // is not equivalent to routing: v3 uses a leading list, except @全体成员.
    function previewDelivery(draft, members, leaderId, continuous, allMembers) {
      const body = draft.trim()
      if (continuous && (allMembers || [...body.matchAll(/@全体成员(?=$|[\s@,.:;!?，。；：！？、）)])/gu)].some(({ index }) => {
        if (!index || MENTION_BEFORE.test(body[index - 1])) return true
        const prefix = body.slice(0, index).toLocaleLowerCase()
        return members.some(m => prefix.endsWith('@' + m.name.toLocaleLowerCase()))
      }))) return { kind: 'broadcast', recipients: members }
      const selected = new Map()
      if (body.includes('@')) {
        const longestFirst = [...members].sort((a, b) => b.name.length - a.name.length)
        if (continuous) {
          const boundary = /^(?:$|[\s@,.:;!?，。；：！？、）)])/u
          let tail = body
          while (tail.startsWith('@')) {
            const address = tail.slice(1)
            const everyone = ['全体成员', '全员', '所有人'].find(name => address.startsWith(name) && boundary.test(address.slice(name.length)))
            const member = everyone ? null : longestFirst.find(m => address.slice(0, m.name.length).toLocaleLowerCase() === m.name.toLocaleLowerCase()
              && boundary.test(address.slice(m.name.length)))
            if (!everyone && !member) return { kind: 'unknown', recipients: [] }
            for (const item of everyone ? members : [member]) selected.set(item.id, item)
            tail = address.slice((everyone ?? member.name).length).replace(/^[\s,，、:：]+/u, '')
          }
        } else {
          // Legacy channels accept mentions within the body and dispatch directly.
          for (const match of body.matchAll(/(?:^|[\s，。；、(（])@/gu)) {
            const tail = body.slice(match.index + match[0].length)
            const lower = tail.toLocaleLowerCase()
            const member = longestFirst.find(m => lower.startsWith(m.name.toLocaleLowerCase())
              && /^(?:$|[\s,.:;!?，。；：！？、）)])/u.test(tail.slice(m.name.length)))
            if (!member) return { kind: 'unknown', recipients: [] }
            selected.set(member.id, member)
          }
        }
      }
      if (!selected.size) {
        const lead = members.find(m => m.id === leaderId)
        return lead ? { kind: 'leader', recipients: [lead] } : { kind: 'missing', recipients: [] }
      }
      return { kind: selected.size === 1 ? 'direct' : continuous ? 'plan' : 'parallel', recipients: [...selected.values()] }
    }

    function DeliveryHint({ ctx, draft, members, leaderId, continuous, allMembers, hideShortcut = false }) {
      const { kind, recipients } = React.useMemo(() => previewDelivery(draft, members, leaderId, continuous, allMembers),
        [draft, members, leaderId, continuous, allMembers])
      const names = recipients.map(m => m.name)
      const showList = kind === 'broadcast' || names.length > 2 || names.some(name => Array.from(name).length > 14)
      const inline = React.useMemo(() => continuous && kind === 'leader' && draft.includes('@')
        && composerMentions(draft, [...members, ...ALL_MENTION_ALIASES]).length > 0, [continuous, kind, draft, members])
      const first = names.slice(0, 2).map(name => {
        const chars = Array.from(name)
        return chars.length > 14 ? chars.slice(0, 13).join('') + '…' : name
      }).join('、')
      const message = textFor(ctx, 'route.' + kind, { count: names.length,
        names: names.length > 2 ? textFor(ctx, 'route.more', { names: first }) : first })
      return h('div', { className: 'gc-composer-meta gc-small' },
        !allMembers && h('span', {
          className: 'gc-composer-route', role: 'status', 'aria-atomic': true,
          'data-attention': kind === 'broadcast' || inline || !names.length || undefined,
          title: names.join('、') || undefined,
        }, message, inline ? ' · ' + textFor(ctx, 'route.inline') : null),
        showList && h('details', { className: 'gc-route-list', key: kind + ':' + recipients.map(m => m.id).join(',') },
          h('summary', null, textFor(ctx, 'route.list')),
          h('ol', { tabIndex: 0 }, recipients.map(m => h('li', { key: m.id }, h('bdi', null, m.name)))),
        ),
        !hideShortcut && h('span', { className: 'gc-composer-hint' }, textFor(ctx, 'composer.hint')),
      )
    }

    function composerMentions(value, options) {
      const names = [...options].sort((left, right) => right.name.length - left.name.length)
      const matches = []
      for (const { index: start } of value.matchAll(/@/g)) {
        if (start && matches.at(-1)?.end !== start && !MENTION_BEFORE.test(value[start - 1])) continue
        const option = names.find(({ name }) => {
          const end = start + 1 + name.length
          return (end === value.length || MENTION_AFTER.test(value[end] ?? ''))
            && value.slice(start + 1, end).toLocaleLowerCase() === name.toLocaleLowerCase()
        })
        if (option) matches.push({ option, start, end: start + 1 + option.name.length })
      }
      return matches
    }

    function mentionAtCaret(input, matches) {
      const end = input.selectionStart
      if (end === null || end === 0 || end !== input.selectionEnd) return null
      const start = input.value.lastIndexOf('@', end - 1)
      if (start < 0 || (start && !MENTION_BEFORE.test(input.value[start - 1])
        && !matches.some(match => match.end === start))) return null
      return { start, end, query: input.value.slice(start + 1, end).toLocaleLowerCase() }
    }

    function quickMemberTarget(channel, target, workspaceId, foreground) {
      if (!channel || !target || !target.memberId || !target.sessionId || !target.name || !target.anchor || !target.workspaceId
        || channel.id !== target.channelId || channel.sessionId !== target.anchor
        || foreground !== target.anchor || workspaceId !== target.workspaceId) return null
      return channel.members.find(m => m.id === target.memberId && m.name === target.name && m.sessionId === target.sessionId
        && m.ready && !m.removedAt && !m.vacant && !m.sessionDeletedAt) ?? null
    }

    // Only insert into the leading address list. Never replace a caret selection,
    // change the first coordinator, or silently turn an individual mention into a broadcast.
    function quickMentionDraft(draft, members, member, continuous, broadcast) {
      const before = previewDelivery(draft, members, null, continuous, broadcast)
      if (before.kind === 'broadcast' || (continuous && /^@(?:全员|所有人)(?=$|[\s@,.:;!?，。；：！？、）)])/u.test(draft.trimStart()))) return { error: 'broadcast' }
      if (before.kind === 'unknown') return { error: 'conflict' }
      if (before.recipients.some(m => m.id === member.id)) return { text: draft }
      let position = draft.length - draft.trimStart().length
      for (const match of composerMentions(draft, members)) {
        if (match.start !== position) break
        position = match.end + /^[\s,，、:：]*/u.exec(draft.slice(match.end))[0].length
      }
      const head = draft.slice(0, position), tail = draft.slice(position)
      const prefix = head && !/\s$/u.test(head) ? ' ' : ''
      const prior = before.recipients.map(m => m.id)
      // A longer member name may also match the beginning of the draft.
      for (const separator of [' ', '： ']) {
        const text = head + prefix + '@' + member.name + separator + tail
        const next = previewDelivery(text, members, null, continuous, false)
        if (next.kind === 'broadcast' || next.recipients.length !== prior.length + 1) continue
        const ids = next.recipients.map(m => m.id)
        if (ids.includes(member.id) && prior.every((id, i) => continuous ? ids[i] === id : ids.includes(id))) return { text }
      }
      return { error: 'conflict' }
    }

    function ChannelMentionInput({ draft, members, broadcastSupported, composerLocked, busy, onDraftChange, onSend, fileControls, sendControls }) {
      const inputRef = React.useRef(null)
      const display = React.useContext(RosterDisplay)
      React.useImperativeHandle(display.composer, () => ({
        canInsert: () => !composing.current && inputRef.current && !inputRef.current.disabled,
        focus() {
          const input = inputRef.current
          if (!input || input.disabled || composing.current) return
          input.focus({ preventScroll: true })
          input.setSelectionRange(input.value.length, input.value.length)
          input.scrollTop = input.scrollHeight
        },
      }), [])
      const backdropRef = React.useRef(null)
      const pickerRef = React.useRef(null)
      const nextCaret = React.useRef(null)
      const composing = React.useRef(false)
      const dismissed = React.useRef(null)
      const listId = React.useId()
      const [picker, setPicker] = React.useState(null)
      const options = React.useMemo(() =>
        broadcastSupported ? [ALL_MEMBERS_MENTION, ...members] : members, [members, broadcastSupported])
      const mentionNames = React.useMemo(() =>
        broadcastSupported ? [...options, ...ALL_MENTION_ALIASES] : options, [options, broadcastSupported])
      const mentions = React.useMemo(() => composerMentions(draft, mentionNames), [draft, mentionNames])
      const matching = picker && !busy
        ? options.filter(option => option.name.toLocaleLowerCase().startsWith(picker.query)) : []
      const activeIndex = Math.min(picker?.active ?? 0, Math.max(0, matching.length - 1))
      const activeId = matching.length ? listId + '-' + activeIndex : undefined

      const syncBackdrop = () => {
        if (!inputRef.current || !backdropRef.current) return
        backdropRef.current.scrollTop = inputRef.current.scrollTop
        backdropRef.current.scrollLeft = inputRef.current.scrollLeft
      }

      const updatePicker = (input, valueChanged = false) => {
        if (valueChanged) dismissed.current = null
        const trigger = composing.current ? null
          : mentionAtCaret(input, valueChanged ? composerMentions(input.value, mentionNames) : mentions)
        if (!trigger || dismissed.current === trigger.start + ':' + trigger.end + ':' + trigger.query) {
          setPicker(null)
          return
        }
        setPicker(current => current?.start === trigger.start && current.end === trigger.end && current.query === trigger.query
          ? current : { ...trigger, active: 0 })
      }

      const closePicker = () => {
        if (picker) dismissed.current = picker.start + ':' + picker.end + ':' + picker.query
        setPicker(null)
      }

      const replaceText = (start, end, text, caret = start + text.length) => {
        const input = inputRef.current
        if (!input) return
        closePicker()
        const next = input.value.slice(0, start) + text + input.value.slice(end)
        if (next === input.value) {
          input.focus()
          input.setSelectionRange(caret, caret)
          return
        }
        nextCaret.current = caret
        onDraftChange(next)
      }

      React.useLayoutEffect(() => {
        const input = inputRef.current
        if (!input) return
        if (nextCaret.current !== null) {
          const caret = nextCaret.current
          nextCaret.current = null
          input.focus({ preventScroll: true })
          input.setSelectionRange(caret, caret)
        }
        syncBackdrop()
      }, [draft])

      React.useLayoutEffect(() => {
        if (activeId) pickerRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
      }, [activeId, activeIndex])

      const chooseMention = (option, trigger) => {
        if (!trigger) return
        const current = mentions.find(match => match.start === trigger.start)
        const end = Math.max(trigger.end, current?.end ?? trigger.end)
        const mention = '@' + option.name
        const separator = /^\s/u.test(draft.slice(end)) ? '' : ' '
        const skipSpace = draft[end] === ' ' ? 1 : 0
        replaceText(trigger.start, end, mention + separator, trigger.start + mention.length + separator.length + skipSpace)
      }

      const insertShortcut = option => {
        if (matching.length) {
          chooseMention(option, picker)
          return
        }
        const firstText = draft.search(/\S/u)
        let position = Math.max(0, firstText)
        let lastEnd = null
        for (const match of mentions) {
          if (match.start !== position) break
          if (match.option.id === option.id || (option.id === 'all' && match.option.id.startsWith('all-'))) {
            inputRef.current?.focus()
            return
          }
          lastEnd = match.end
          position = lastEnd + (/^[\s,，、:：]*/u.exec(draft.slice(lastEnd))?.[0].length ?? 0)
        }
        const start = lastEnd ?? position
        const text = (lastEnd === null ? '' : ' ') + '@' + option.name
        const separator = /^\s/u.test(draft.slice(start)) ? '' : ' '
        replaceText(start, start, text + separator, start + text.length + separator.length + (draft[start] === ' ' ? 1 : 0))
      }

      const handleKey = event => {
        if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
        const input = event.currentTarget
        const modified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey
        if (matching.length && !modified) {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            closePicker()
            return
          }
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            const direction = event.key === 'ArrowUp' ? -1 : 1
            setPicker({ ...picker, active: (activeIndex + direction + matching.length) % matching.length })
            return
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            chooseMention(matching[activeIndex], picker)
            return
          }
        }
        if (event.key === 'Backspace' && !modified && input.selectionStart === input.selectionEnd) {
          const caret = input.selectionStart
          const mention = mentions.find(({ start, end }) =>
            caret > start && (caret <= end || (caret === end + 1 && draft[end] === ' ')))
          if (mention) {
            event.preventDefault()
            replaceText(mention.start, Math.max(mention.end, caret), '')
          }
          return
        }
        if (event.key !== 'Enter') return
        event.preventDefault()
        if (modified) replaceText(input.selectionStart, input.selectionEnd, '\n')
        else {
          closePicker()
          void onSend()
        }
      }

      let end = 0
      const highlights = mentions.flatMap(mention => {
        const items = [draft.slice(end, mention.start),
          h('mark', { key: mention.start, className: 'gc-mention-mark' }, draft.slice(mention.start, mention.end))]
        end = mention.end
        return items
      })
      const rows = composerLocked ? 2 : Math.min(12, Math.max(2, draft.split('\n').length))
      return h(React.Fragment, null,
        h('div', { className: 'gc-mention-editor' },
          h('div', { className: 'gc-mention-backdrop', ref: backdropRef, 'aria-hidden': true },
            highlights, draft.slice(end), '\u200b'),
          h('textarea', {
            ref: inputRef, className: 'gc-input', rows,
            'data-height-locked': composerLocked ? '' : undefined,
            value: draft, disabled: busy,
            'aria-label': '频道消息输入', 'aria-autocomplete': 'list',
            'aria-controls': matching.length ? listId : undefined, 'aria-activedescendant': activeId,
            placeholder: '发消息，或在开头 @成员。未点名交给组长',
            onChange: event => {
              onDraftChange(event.currentTarget.value)
              updatePicker(event.currentTarget, true)
            },
            onSelect: event => updatePicker(event.currentTarget),
            onFocus: event => updatePicker(event.currentTarget),
            onBlur: () => setPicker(null),
            onScroll: syncBackdrop,
            onCompositionStart: () => { composing.current = true; setPicker(null) },
            onCompositionEnd: event => { composing.current = false; updatePicker(event.currentTarget, true) },
            onKeyDown: handleKey,
          }),
          matching.length ? h('ul', {
            ref: pickerRef, id: listId, role: 'listbox', 'aria-label': '选择要点名的成员', className: 'gc-mention-picker',
          }, matching.map((option, index) => h('li', {
            key: option.id, id: listId + '-' + index, role: 'option', 'aria-selected': index === activeIndex,
            className: 'gc-mention-option',
            onMouseDown: event => event.preventDefault(),
            onClick: () => chooseMention(option, picker),
          }, '@' + option.name))) : null,
        ),
        h('div', { className: 'gc-footer-bar' },
          fileControls,
          h('div', { className: 'gc-mentions', 'aria-label': '点名成员' }, options.map(option => h('button', {
            key: option.id, type: 'button', className: 'gc-link gc-small gc-mention',
            title: '点名' + option.name + '处理此需求', disabled: busy,
            onMouseDown: event => event.preventDefault(),
            onClick: () => insertShortcut(option),
          }, '@' + option.name))),
          sendControls,
        ),
      )
    }

    function taskTime(channel, task) {
      const ids = [task.resultId, task.questionId, task.sourceId, task.requestId,
        ...(Array.isArray(task.answers) ? task.answers : [])]
      const times = ids.map(id => messageOf(channel, id)?.at).filter(at => Number.isFinite(at))
      return times.length ? Math.max(...times) : 0
    }

    function taskHasReceipt(task) {
      return (Array.isArray(task.receipts) && task.receipts.length > 0)
        || (typeof task.noticeId === 'string' && task.noticeId.length > 0)
        || (typeof task.settledNotice === 'string' && task.settledNotice.length > 0)
    }

    function receiptRows(task) {
      return Array.isArray(task.receipts) ? task.receipts : []
    }

    // Each receipt records one notice delivery to one member, so receipts are the
    // attempts the interface shows. A 0.2.0 receipt can omit turn, settledTool,
    // memberName and the published message, so every lookup here stays optional.
    function emptyAttemptsText(channel, task) {
      if (task.status === 'queued') return '尚未向执行成员投递'
      return channel.rulesVersion === 3 ? '暂无执行记录' : '这条任务没有领取收据（旧版频道记录）'
    }

    function attemptsOf(channel, task) {
      const receipts = receiptRows(task)
      const byNotice = new Map(receipts.filter(row => row?.noticeId).map(row => [row.noticeId, row]))
      const records = Array.isArray(task.attempts) ? task.attempts : []
      const merged = new Map()
      for (const record of records) {
        const receipt = byNotice.get(record.noticeId) || {}
        merged.set(record.noticeId || `attempt-${merged.size}`, { ...record, ...receipt, attempt: record, actions: receipt.actions ?? [] })
      }
      for (const receipt of receipts) {
        const key = receipt?.noticeId || `receipt-${merged.size}`
        const current = merged.get(key)
        merged.set(key, { ...(current || {}), ...receipt, attempt: current?.attempt ?? null, actions: receipt?.actions ?? [] })
      }
      const rows = [...merged.values()].map(record => {
        const published = messageOf(channel, record.resultId)
          || messageOf(channel, record.questionId)
          || messageOf(channel, record.assignmentId)
          || (channel.messages ?? []).find(row => record.noticeId && row.taskId === task.id && row.noticeId === record.noticeId)
        return {
          noticeId: typeof record.noticeId === 'string' ? record.noticeId : null,
          turn: Number.isSafeInteger(record.turn) ? record.turn : null,
          tool: typeof record.settledTool === 'string' ? record.settledTool : null,
          memberName: record.memberName || memberOf(channel, record.memberId)?.name || null,
          instruction: record.instruction ?? task.instruction,
          message: published ?? null,
          child: record.childTaskId ? (channel.tasks ?? []).find(row => row.id === record.childTaskId) ?? null : null,
          status: record.attempt?.status ?? null,
          reason: record.attempt?.reason ?? null,
          at: record.attempt?.at ?? record.at ?? null,
          endedAt: Number.isFinite(record.attempt?.endedAt) ? record.attempt.endedAt
            : Number.isFinite(record.endedAt) ? record.endedAt : null,
          actions: record.actions,
        }
      })
      return rows.sort((left, right) => (left.turn ?? left.at ?? 0) - (right.turn ?? right.at ?? 0))
    }

    // The channel file is the only source this browser panel reads. Keep these
    // calculations over persisted fields; taskDetails/canSummarize from the
    // engine's channel_read projection is deliberately not used here.
    function blockingChildrenOf(channel, task) {
      return (channel.tasks ?? []).filter(child => child.parentId === task.id && !CLOSED_STATUS.includes(child.status))
    }

    function runningDiscussionsOf(channel, task) {
      return (channel.discussions ?? []).filter(discussion => discussion.taskId === task.id && discussion.status === 'running')
    }

    function handoffsOf(channel, task) {
      const tasks = channel.tasks ?? []
      const sourceBySuccessor = new Map(tasks.filter(row => row.successorTaskId).map(row => [row.successorTaskId, row]))
      const entries = Array.isArray(task.handoffs) ? task.handoffs : []
      const seen = new Set()
      const rows = []
      for (const [index, entry] of entries.entries()) {
        if (!entry || typeof entry !== 'object') continue
        const toTaskId = entry.toTaskId ?? null
        // A forward entry copied onto the successor has no fromTaskId. Resolve
        // the source through its successorTaskId so a multi-hop chain keeps the
        // original member instead of attributing the handoff to the new owner.
        const fromTaskId = entry.fromTaskId
          ?? (toTaskId ? sourceBySuccessor.get(toTaskId)?.id : null)
          ?? task.id
        const fromTask = tasks.find(row => row.id === fromTaskId) ?? null
        const toTask = toTaskId ? tasks.find(row => row.id === toTaskId) ?? null : null
        const fromMemberId = entry.fromMemberId ?? fromTask?.memberId ?? task.memberId
        const toMemberId = entry.toMemberId ?? null
        const key = `${fromTaskId ?? ''}|${fromMemberId ?? ''}|${toMemberId ?? ''}|${entry.at ?? ''}|${entry.reason ?? ''}`
        if (seen.has(key)) continue
        seen.add(key)
        rows.push({
          ...entry,
          key: `${key}|${index}`,
          fromTaskId,
          toTaskId,
          fromMemberId,
          toMemberId,
          fromTask,
          toTask,
          fromMember: memberOf(channel, fromMemberId),
          toMember: memberOf(channel, toMemberId),
        })
      }
      return rows.sort((left, right) => (left.at ?? 0) - (right.at ?? 0) || left.key.localeCompare(right.key))
    }

    function taskTiming(channel, task, attempts, now) {
      const request = messageOf(channel, task.requestId)
      const source = messageOf(channel, task.sourceId)
      const starts = attempts.map(attempt => Number.isFinite(attempt.at) ? attempt.at
        : Number.isFinite(attempt.message?.at) ? attempt.message.at : null).filter(Number.isFinite)
      const createdCandidates = [
        Number.isFinite(task.at) ? task.at : null,
        Number.isFinite(request?.at) ? request.at : null,
        Number.isFinite(source?.at) ? source.at : null,
        ...starts,
      ].filter(Number.isFinite)
      const createdAt = createdCandidates.length ? Math.min(...createdCandidates) : null
      const live = !CLOSED_STATUS.includes(task.status)
      const closedAttemptStatuses = new Set(['completed', 'cancelled', 'interrupted', 'yielded', 'requeued'])
      let executedMs = 0
      let hasAttempts = false
      let hasExecution = false
      for (const attempt of attempts) {
        const start = Number.isFinite(attempt.at) ? attempt.at
          : Number.isFinite(attempt.message?.at) ? attempt.message.at : null
        if (start !== null) hasAttempts = true
        const status = typeof attempt.status === 'string' ? attempt.status : null
        const hasEvidence = Number.isFinite(attempt.endedAt) || status !== null
        if (start === null || !hasEvidence) continue
        hasExecution = true
        const finished = Number.isFinite(attempt.endedAt) ? attempt.endedAt
          : Number.isFinite(attempt.message?.at) ? attempt.message.at
            : closedAttemptStatuses.has(status) ? start : now
        executedMs += Math.max(0, finished - start)
      }
      const closedEnds = [
        ...attempts.map(attempt => Number.isFinite(attempt.endedAt) ? attempt.endedAt
          : Number.isFinite(attempt.message?.at) ? attempt.message.at : null),
        messageOf(channel, task.resultId)?.at,
        messageOf(channel, task.questionId)?.at,
        ...(Array.isArray(task.history) ? task.history.map(entry => entry.at) : []),
      ].filter(Number.isFinite)
      const endAt = live ? now : closedEnds.length ? Math.max(...closedEnds) : null
      const totalMs = createdAt !== null && endAt !== null ? Math.max(0, endAt - createdAt) : null
      const waitingMs = totalMs === null ? null
        : hasExecution ? Math.max(0, totalMs - executedMs)
          : live && !hasAttempts ? totalMs : null
      return {
        createdAt, endAt, totalMs, waitingMs,
        executedMs: hasExecution ? executedMs : live && !hasAttempts ? 0 : null,
        hasAttempts, hasExecution, live,
      }
    }

    function timingLines(ctx, timing) {
      const lines = []
      if (timing.createdAt === null) {
        lines.push(textFor(ctx, 'task.noTiming'))
        return lines
      }
      if (timing.live && !timing.hasAttempts) {
        if (timing.waitingMs !== null) lines.push(textFor(ctx, 'task.waitingFor', { duration: durationLabel(timing.waitingMs, ctx) }))
        lines.push(textFor(ctx, 'task.notStarted'))
        return lines
      }
      if (!timing.hasExecution) {
        if (timing.totalMs !== null) lines.push(textFor(ctx, 'task.totalFor', { duration: durationLabel(timing.totalMs, ctx) }))
        lines.push(textFor(ctx, 'task.timingUnknown'))
        return lines
      }
      if (timing.waitingMs !== null) lines.push(textFor(ctx, 'task.waitingFor', { duration: durationLabel(timing.waitingMs, ctx) }))
      if (timing.executedMs !== null) lines.push(textFor(ctx, 'task.executedFor', { duration: durationLabel(timing.executedMs, ctx) }))
      if (timing.totalMs !== null) lines.push(textFor(ctx, 'task.totalFor', { duration: durationLabel(timing.totalMs, ctx) }))
      return lines
    }

    function TaskReference(props) {
      const { ctx, channel, task, onOpenTask, onJump } = props
      if (!task) return null
      const member = memberOf(channel, task.memberId)
      const sourceId = task.sourceId || task.requestId
      return h('div', { className: 'gc-task-ref', 'data-gc-task-ref': task.id },
        h('div', { className: 'gc-small' }, textFor(ctx, 'task.referenceStatus', { status: statusLabel(task.status) }),
          member ? ` · ${textFor(ctx, 'task.referenceMember', { member: member.name })}` : ''),
        h('div', { className: 'gc-small', style: { marginTop: 2 } }, textFor(ctx, 'task.referenceInstruction', { instruction: task.instruction || '—' })),
        task.error ? h('div', { className: 'gc-error gc-small', style: { marginTop: 2 } }, task.error) : null,
        h('div', { className: 'gc-task-actions' },
          onOpenTask ? h('button', {
            type: 'button', className: 'gc-button',
            onClick: () => onOpenTask(task.id),
          }, textFor(ctx, 'task.openReference')) : null,
          onJump && sourceId ? h('button', {
            type: 'button', className: 'gc-link gc-small',
            onClick: () => onJump(sourceId),
          }, textFor(ctx, 'task.jumpReference')) : null,
        ),
      )
    }

    function HandoffChain(props) {
      const { ctx, channel, task, onOpenTask, onJump } = props
      const entries = handoffsOf(channel, task)
      const [trace, setTrace] = React.useState(null)
      if (!entries.length) return null
      const toggleTrace = entry => setTrace(current => current === entry.key ? null : entry.key)
      return h('div', { className: 'gc-handoff-chain', 'data-gc-handoffs': entries.length },
        h('strong', { className: 'gc-small' }, textFor(ctx, 'task.handoffs', { count: entries.length })),
        entries.map(entry => {
          const fromName = entry.fromMember?.name || memberOf(channel, entry.fromMemberId)?.name || '成员'
          const toName = entry.toMember?.name || memberOf(channel, entry.toMemberId)?.name || '成员'
          const fromTask = entry.fromTask
          const toTask = entry.toTask
          return h('div', { key: entry.key, className: 'gc-handoff', 'data-gc-handoff': entry.key },
            h('div', { className: 'gc-small' }, `${fromName} → ${toName}`),
            entry.reason ? h('div', { className: 'gc-small' }, textFor(ctx, 'task.handoffReason', { reason: entry.reason })) : null,
            (() => {
              const progress = Array.isArray(entry.progress) ? entry.progress
                : entry.progress ? [{ text: String(entry.progress) }] : []
              if (!progress.length) return null
              return h('div', { className: 'gc-lineage', 'data-gc-handoff-progress': progress.length },
                progress.slice(-5).map((item, index) => {
                  const row = item && typeof item === 'object' ? item : { text: String(item ?? '') }
                  return h('div', { key: index, className: 'gc-small' },
                    `• ${row.tool ? `${toolLabel[row.tool] || row.tool} · ` : ''}${row.text || JSON.stringify(row)}`)
                }),
              )
            })(),
            entry.at ? h('div', { className: 'gc-small' }, textFor(ctx, 'task.handoffAt', { time: timeLabel(entry.at) })) : null,
            h('div', { className: 'gc-task-actions' },
              fromTask && fromTask.id !== task.id ? h('button', {
                type: 'button', className: 'gc-button',
                onClick: () => { toggleTrace(entry); if (onOpenTask) onOpenTask(fromTask.id) },
              }, textFor(ctx, 'task.openReference')) : null,
              toTask && toTask.id !== task.id ? h('button', {
                type: 'button', className: 'gc-button',
                onClick: () => { toggleTrace(entry); if (onOpenTask) onOpenTask(toTask.id) },
              }, textFor(ctx, 'task.openReference')) : null,
              onJump && (fromTask?.sourceId || fromTask?.requestId) ? h('button', {
                type: 'button', className: 'gc-link gc-small',
                onClick: () => onJump(fromTask.sourceId || fromTask.requestId),
              }, textFor(ctx, 'task.jumpReference')) : null,
            ),
            trace === entry.key ? h(React.Fragment, null,
              fromTask ? h(TaskReference, { ctx, channel, task: fromTask, onOpenTask, onJump }) : null,
              toTask ? h(TaskReference, { ctx, channel, task: toTask, onOpenTask, onJump }) : null,
            ) : null,
          )
        }),
      )
    }

    function DiscussionDetails(props) {
      const { ctx, channel, discussion } = props
      const [state, setState] = React.useState({})
      const loadTurn = turn => {
        const key = turn.contentId ?? turn.taskId
        setState(current => ({ ...current, [key]: { loading: true } }))
        if (!turn.contentId) {
          setState(current => ({ ...current, [key]: { error: '该棒没有正文文件标识' } }))
          return
        }
        readWorkspaceText(ctx, channel.sessionId, `.dsh-group/discussion-turns/${channel.id}/${turn.contentId}.txt`)
          .then(body => setState(current => ({ ...current, [key]: { text: body } })))
          .catch(error => setState(current => ({ ...current, [key]: { error: errorText(error) } })))
      }
      React.useEffect(() => {
        for (const turn of discussion.turns ?? []) loadTurn(turn)
      }, [ctx, channel.id, channel.sessionId, discussion.id, (discussion.turns ?? []).map(turn => turn.contentId ?? turn.taskId).join('|')])

      const turns = discussion.turns ?? []
      return h('div', { className: 'gc-lineage' },
        h('strong', null, textFor(ctx, 'discussion.title', { topic: discussion.topic })),
        h('div', { className: 'gc-small' }, `状态：${statusLabel(discussion.status)} · ${turns.length}/5 棒`),
        turns.map(turn => {
          const key = turn.contentId ?? turn.taskId
          const entry = state[key] ?? { loading: true }
          const member = (discussion.participants ?? []).find(row => row.id === turn.memberId)
          return h('div', { key: key, className: 'gc-discussion-turn' },
            h('div', { className: 'gc-small' }, textFor(ctx, 'discussion.turn', {
              number: turn.number, member: member?.name || '成员', status: statusLabel(turn.status),
            })),
            entry.loading ? h('p', { className: 'gc-small' }, textFor(ctx, 'discussion.loading')) : null,
            entry.error ? h(React.Fragment, null,
              h('div', { className: 'gc-error gc-small' }, textFor(ctx, 'discussion.turnFail', { number: turn.number, error: entry.error })),
              h('button', {
                type: 'button', className: 'gc-button', style: { width: 'auto' },
                onClick: () => loadTurn(turn),
              }, textFor(ctx, 'discussion.turnRetry')),
            ) : null,
            entry.text ? h('div', { className: 'gc-small', style: { marginTop: 3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, entry.text) : null,
          )
        }),
      )
    }

    function taskLineage(channel, task) {
      const chain = []
      const seen = new Set()
      let current = task
      while (current && !seen.has(current.id)) {
        seen.add(current.id)
        chain.push(current)
        current = current.parentId ? channel.tasks.find(candidate => candidate.id === current.parentId) : null
      }
      return chain.reverse()
    }

    function TaskReceiptDialog(props) {
      const { ctx, channel, task, onClose, onReturn, onSelectTask, availableTasks } = props
      const selected = task
      const sectionRef = React.useRef(null)
      useModalBehaviour(sectionRef, onClose, false)
      const member = selected && channel.members.find(row => row.id === selected.memberId)
      const lineage = selected ? taskLineage(channel, selected) : []
      const rootTask = lineage[0]
      const requestId = selected && (selected.requestId || rootTask?.requestId || rootTask?.sourceId || selected.sourceId)
      const original = requestId && channel.messages.find(message => message.id === requestId)
      const assignedMessage = selected && channel.messages.find(message => message.id === selected.sourceId)
      const resultId = selected && (selected.resultId || receiptRows(selected).map(row => typeof row === 'object' && row ? row.resultId : undefined).find(Boolean))
      const result = resultId && channel.messages.find(message => message.id === resultId)
      const attempts = selected ? attemptsOf(channel, selected) : []
      const now = useNow(Boolean(selected && !CLOSED_STATUS.includes(selected.status)))
      const timing = selected ? taskTiming(channel, selected, attempts, now) : null
      const timingBits = timing ? timingLines(ctx, timing) : []

      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
      }, h('section', {
        className: 'gc-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'gc-receipt-title',
        ref: sectionRef,
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-receipt-title' }, `来自频道「${channel.name}」的任务记录`),
          h('button', { className: 'gc-button', type: 'button', onClick: onClose }, '关闭'),
        ),
        availableTasks.length > 1 ? h('label', { className: 'gc-stack' }, '选择一项任务', h('select', {
          className: 'gc-select', value: selected?.id || '',
          onChange: event => {
            const value = availableTasks.find(row => row.task.id === event.target.value)
            onSelectTask?.(value?.task || null)
          },
        }, availableTasks.map(row => h('option', { key: row.task.id, value: row.task.id }, boundedLabel(`${row.member.name} · ${row.task.instruction}`)))),
          availableTasks.length > 1 ? h('span', { className: 'gc-small' }, textFor(ctx, 'receipt.newest')) : null) : null,
        selected ? h(React.Fragment, null,
          h('p', null, h('strong', null, '执行成员：'), member?.name || '成员', ' · ', statusLabel(selected.status)),
          timingBits.length ? h('div', { className: 'gc-timing', 'data-gc-timing': timingBits.length },
            timingBits.map((line, index) => h('span', { key: `${line}-${index}` }, line))) : null,
          h('p', null, h('strong', null, '原始频道需求：'), original?.text || '原消息已不在当前记录中'),
          h('div', { className: 'gc-lineage' },
            h('strong', null, '交办经过'),
            lineage.map((step, index) => {
              const stepMember = channel.members.find(row => row.id === step.memberId)
              const source = channel.messages.find(message => message.id === step.sourceId)
              return h('div', { key: step.id, className: 'gc-lineage-row' },
                h('div', null, `${index + 1}. ${step.assignedBy?.name || '成员'} → ${stepMember?.name || '成员'}`),
                h('div', { className: 'gc-small' }, step.instruction || source?.text || '—'),
              )
            }),
          ),
          assignedMessage && assignedMessage.id !== original?.id ? h('p', { className: 'gc-small' }, `本次任务来源：${assignedMessage.author?.name || '成员'} · ${assignedMessage.text}`) : null,
          h(HandoffChain, {
            ctx, channel, task: selected,
            onJump: messageId => onReturn(channel.id, messageId),
          }),
          attempts.length ? h('div', { className: 'gc-lineage' },
            h('strong', null, `每次尝试（${attempts.length}）`),
            attempts.map((attempt, index) => h('div', { key: `${attempt.noticeId ?? 'legacy'}-${index}`, className: 'gc-attempt' },
              h('div', { className: 'gc-small' },
                `第 ${index + 1} 次${attempt.turn !== null ? ` · 会话轮次 ${attempt.turn}` : ' · 轮次未记录'}`,
                attempt.tool ? ` · ${toolLabel[attempt.tool] ?? attempt.tool}` : ' · 交付方式未记录',
                attempt.memberName ? ` · 交给 ${attempt.memberName}` : '',
                attempt.at ? ` · ${timeLabel(attempt.at)}` : attempt.message ? ` · ${timeLabel(attempt.message.at)}` : '',
                attempt.endedAt ? ` → ${timeLabel(attempt.endedAt)}` : '',
                attempt.status ? ` · ${statusLabel(attempt.status)}` : '',
              ),
            attempt.reason ? h('div', { className: 'gc-error gc-small' }, attempt.reason) : null,
            attempt.message ? h('div', { className: 'gc-small', style: { marginTop: 3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, attempt.message.text) : null,
            attempt.child ? h('div', { className: 'gc-small', style: { marginTop: 3 } }, `子任务 ${attempt.child.id.slice(0, 8)} · ${statusLabel(attempt.child.status)}`) : null,
            attempt.actions?.length ? h('div', { className: 'gc-lineage' },
              h('strong', { className: 'gc-small' }, `本次操作 ${attempt.actions.length}`),
              attempt.actions.map((action, actionIndex) => {
                const actionMessage = messageOf(channel, action.resultId || action.questionId || action.assignmentId)
                const child = action.childTaskId ? channel.tasks.find(row => row.id === action.childTaskId) : null
                return h('div', { key: action.callId || actionIndex, className: 'gc-small', style: { marginTop: 4 } },
                  `${toolLabel[action.tool] || action.tool || '频道操作'}${timeLabel(action.at) ? ` · ${timeLabel(action.at)}` : ''}`,
                  actionMessage ? ` · ${actionMessage.text}` : '',
                  child ? ` · 子任务 ${child.id.slice(0, 8)}（${statusLabel(child.status)}）` : '',
                  action.discussionId ? ` · 双人讨论 ${channel.discussions.find(item => item.id === action.discussionId)?.topic || ''}` : '',
                )
              }),
            ) : null,
          )),
          ) : h('p', { className: 'gc-small' }, emptyAttemptsText(channel, selected)),
          (channel.discussions ?? []).filter(item => item.taskId === selected.id).map(item => h(DiscussionDetails, {
            key: item.id, ctx: props.ctx, channel, discussion: item,
          })),
          Array.isArray(selected.history) && selected.history.length ? h('div', { className: 'gc-lineage' },
            h('strong', { className: 'gc-small' }, `任务操作记录（${selected.history.length}）`),
            selected.history.map((entry, index) => h('div', {
              key: `${entry.kind}-${entry.at ?? index}`, className: 'gc-small', style: { marginTop: 4 },
            }, `${entry.kind === 'retry' ? textFor(ctx, 'task.resend') : entry.kind === 'pause' ? textFor(ctx, 'task.pause') : entry.kind === 'cancel' ? '取消' : entry.kind || '操作'}${timeLabel(entry.at) ? ` · ${timeLabel(entry.at)}` : ''}${entry.reason ? ` · ${entry.reason}` : ''}`)),
          ) : null,
          result ? h('p', null, h('strong', null, '已公开提交：'), result.text) : null,
          h('div', { className: 'gc-row', style: { justifyContent: 'flex-end', marginTop: 14 } },
            h('button', {
              type: 'button', className: 'gc-button gc-active', disabled: !requestId,
              onClick: () => onReturn(channel.id, requestId),
            }, '跳回频道原消息'),
          ),
        ) : h('p', { className: 'gc-small' }, '没有可显示的频道任务记录。'),
      )))
    }

    function stoppedAttempt(task) {
      const attempt = task.attempts?.at(-1)
      return ['paused','waiting'].includes(task.status) && !task.manualPause && !task.waitingForChildren
        && attempt?.status === 'interrupted' && attempt.stopped?.noticeId === attempt.noticeId ? attempt.stopped : null
    }

    function TaskAnswer({ ctx, channel, task, busy, run, answers, setDraftAnswer, answerIds }) {
      const answerRef = React.useRef(null)
      const pendingAnswerCaret = React.useRef(null)
      const value = answers[task.id] ?? ''
      React.useEffect(() => {
        const position = pendingAnswerCaret.current
        if (position === null) return
        pendingAnswerCaret.current = null
        const element = answerRef.current
        if (element) {
          element.focus()
          element.setSelectionRange(position, position)
        }
      }, [value])
      if (task.status !== 'waiting') return null
      const pendingQuestionId = task.pendingQuestionId ?? task.questionId
      const question = messageOf(channel, pendingQuestionId)
      if (!question || question.closedByTransfer || question.closedByDeletion) return null
      const draft = value.trim()
      // One answer per click, keyed by the text, so a double click posts once and a
      // failed post can be retried with the same message id.
      const postAnswer = async body => {
        const key = `${task.id}\n${body}`
        const id = answerIds.current[key] ?? crypto.randomUUID()
        answerIds.current[key] = id
        const ok = await run({
          op: 'post', id, text: body, answerTo: task.id,
          ...(pendingQuestionId ? { questionId: pendingQuestionId } : {}),
        })
        if (ok) {
          setDraftAnswer(task.id, '')
          delete answerIds.current[key]
        }
        return ok
      }
      const insertAnswerBreak = () => {
        const element = answerRef.current
        if (!element) return
        const start = element.selectionStart ?? element.value.length
        const end = Math.max(element.selectionEnd ?? start, start)
        setDraftAnswer(task.id, element.value.slice(0, start) + '\n' + element.value.slice(end))
        pendingAnswerCaret.current = start + 1
      }
      return h('div', { className: 'gc-answer-panel' },
        h('strong', null, '成员提问：', question.text),
          stoppedAttempt(task) && question.interruptedNoticeId ? h('div', { className: 'gc-watch gc-small' },
            textFor(ctx, 'watch.note'), h('button', { type: 'button', className: 'gc-button gc-recover', disabled: busy || Boolean(draft),
              onClick: () => { void postAnswer(textFor(ctx, 'watch.resume')) } }, textFor(ctx, 'watch.action'))) : null,
          Array.isArray(question?.options) && question.options.length ? h('div', { className: 'gc-choices', 'aria-label': textFor(ctx, 'answer.title') },
          question.options.map((option, index) => h('button', {
            key: index, type: 'button', className: 'gc-button', disabled: busy,
            onClick: () => { void postAnswer(String(option)) },
          }, String(option))),
        ) : null,
        h('div', { className: 'gc-task-actions gc-answer-input' },
          h('label', { className: 'gc-small' }, textFor(ctx, 'answer.free'),
            h('textarea', {
              ref: answerRef, className: 'gc-input', rows: Math.min(6, Math.max(2, value.split('\n').length)),
              placeholder: textFor(ctx, 'answer.placeholder'),
              value, disabled: busy,
              onChange: event => setDraftAnswer(task.id, event.target.value),
              onKeyDown: event => {
                if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
                if (event.key !== 'Enter') return
                event.preventDefault()
                insertAnswerBreak()
              },
            }),
            h('span', { className: 'gc-composer-hint gc-small' }, textFor(ctx, 'answer.hint')),
          ),
          h('button', {
            type: 'button', className: 'gc-button gc-primary', disabled: busy || !draft,
            onClick: () => { void postAnswer(draft) },
          }, textFor(ctx, 'answer.submit')),
        ),
      )
    }

    // Shared detail block: instruction, request, assignment source, published
    // result, the question-and-answer thread, every attempt, and the actions the
    // record still allows. All fields are read defensively so a 0.2.0 channel
    // without receipts, answers, turn numbers or timestamps renders the same way.
    function TaskDetail(props) {
      const { ctx, channel, task, busy, run, onJump, onOpenTask, cancelReasons, setCancelReason, cancelIds, cwd, onOpenFile } = props
      const request = messageOf(channel, task.requestId)
      const source = messageOf(channel, task.sourceId)
      const result = messageOf(channel, task.resultId)
      const internalResult = task.internalResult
      const taskFiles = [...new Set([...(result?.files ?? []), ...(internalResult?.files ?? []), ...(task.files ?? [])])]
      const pendingQuestionId = task.pendingQuestionId ?? (task.status === 'waiting' ? task.questionId : null)
      const question = messageOf(channel, pendingQuestionId ?? task.questionId)
      const answerRows = (Array.isArray(task.answers) ? task.answers : [])
        .map(id => messageOf(channel, id)).filter(Boolean)
      const attempts = attemptsOf(channel, task)
      const now = useNow(!CLOSED_STATUS.includes(task.status))
      const timing = taskTiming(channel, task, attempts, now)
      const blockingChildren = blockingChildrenOf(channel, task)
      const runningDiscussions = runningDiscussionsOf(channel, task)
      const dependencies = (task.dependsOn ?? []).map(id => (channel.tasks ?? []).find(row => row.id === id)).filter(Boolean)
      const unresolved = dependencies.filter(row => !['done', 'completed'].includes(row.status))
      const structural = Boolean(task.treeRootId && (task.kind === 'request' || task.kind === 'submission'
        || task.kind === 'discussion' && !task.planningStage))
      const stopping = task.status === 'paused' && props.activities?.has(task.manualPause?.noticeId)
      const retryable = task.status === 'paused' && !memberOf(channel, task.memberId)?.sessionDeletedAt && (structural ? task.handoff?.status === 'failed'
        : !task.waitingForChildren && unresolved.length === 0)
      const waitingForChildren = Boolean(task.waitingForChildren)
      const hasChildren = (channel.tasks ?? []).some(child => child.parentId === task.id)
      const hasDiscussions = (channel.discussions ?? []).some(discussion => discussion.taskId === task.id)
      const summaryRelevant = !CLOSED_STATUS.includes(task.status)
        && (blockingChildren.length > 0 || runningDiscussions.length > 0 || waitingForChildren || hasChildren || hasDiscussions)
      const canSummarize = blockingChildren.length === 0 && runningDiscussions.length === 0 && !waitingForChildren
      const summaryReasons = []
      if (blockingChildren.length) summaryReasons.push(textFor(ctx, 'task.summaryChildren', { count: blockingChildren.length }))
      if (runningDiscussions.length) summaryReasons.push(textFor(ctx, 'task.summaryDiscussion'))
      if (waitingForChildren && !blockingChildren.length) summaryReasons.push(textFor(ctx, 'task.summaryWaiting'))
      const timingBits = timingLines(ctx, timing)
      const [transferTarget, setTransferTarget] = React.useState('')
      const [transferReason, setTransferReason] = React.useState('')
      // One cancel operation carries the reason; the server notifies the leader, so
      // no plain post and no second button are needed here.
      const cancel = async () => {
        const key = `cancel:${task.id}`
        const id = cancelIds.current[key] ?? crypto.randomUUID()
        cancelIds.current[key] = id
        const reason = (cancelReasons[task.id] ?? '').trim()
        const ok = await run({ op: 'cancel', taskId: task.id, id, ...(reason ? { reason } : {}) })
        if (ok) {
          setCancelReason(task.id, '')
          delete cancelIds.current[key]
        }
      }
      const transferMembers = activeMembers(channel).filter(member => member.id !== task.memberId && member.ready !== false)
      return h(React.Fragment, null,
        h('div', { className: 'gc-task-detail', style: { marginTop: 6 } }, task.instruction),
        task.kind === 'submission' && task.recipientId ? h('div', { className: 'gc-small', style: { marginTop: 4 } },
          '交给 ' + (memberOf(channel, task.recipientId)?.name || '指定成员')
          + (task.handoff?.status === 'delivered' ? ' · 已交接' : task.handoff?.status === 'failed' ? ' · 交接失败' : ' · 等待交接'),
        ) : null,
        unresolved.length ? h('div', { className: 'gc-blockers', 'aria-label': '前置任务' },
          h('strong', { className: 'gc-small' }, '等待前置任务'),
          unresolved.map(row => h('button', {
            key: row.id, type: 'button', className: 'gc-link gc-small', onClick: () => onOpenTask?.(row.id),
          }, taskGoal(channel, row) + ' · ' + statusLabel(row.status))),
        ) : null,
        task.error ? h('div', { className: 'gc-error gc-small', style: { marginTop: 4 } }, `执行暂停：${task.error}`) : null,
        task.cancellation ? h('div', { className: 'gc-small', style: { marginTop: 4 } },
          textFor(ctx, 'cancel.byUser'),
          task.cancellation.reason ? ` · ${task.cancellation.reason}` : '',
          timeLabel(task.cancellation.at) ? ` · ${timeLabel(task.cancellation.at)}` : '',
        ) : null,
        h('div', { className: 'gc-timing', 'data-gc-timing': timingBits.length },
          timingBits.map((line, index) => h('span', { key: `${line}-${index}` }, line))),
        blockingChildren.length ? h('div', { className: 'gc-blockers', 'data-gc-blockers': blockingChildren.length },
          h('div', { className: 'gc-small', style: { fontWeight: 650 } }, textFor(ctx, 'task.blockedBy', { count: blockingChildren.length })),
          blockingChildren.map(child => {
            const childMember = memberOf(channel, child.memberId)
            const lastAttempt = attemptsOf(channel, child).at(-1)
            const reason = child.error || lastAttempt?.reason || null
            const childSource = child.sourceId || child.requestId
            return h('div', { key: child.id, className: 'gc-blocker', 'data-gc-blocker': child.id },
              h('div', { className: 'gc-small' },
                h('strong', null, childMember?.name || '成员'),
                ` · ${statusLabel(child.status)}`,
              ),
              h('div', { className: 'gc-small', style: { marginTop: 2 } }, child.instruction || '—'),
              reason ? h('div', { className: 'gc-error gc-small', style: { marginTop: 2 } }, textFor(ctx, 'task.blockedReason', { reason })) : null,
              h('div', { className: 'gc-task-actions' },
                onOpenTask ? h('button', {
                  type: 'button', className: 'gc-button',
                  onClick: () => onOpenTask(child.id),
                }, textFor(ctx, 'task.openChild')) : null,
                onJump && childSource ? h('button', {
                  type: 'button', className: 'gc-link gc-small',
                  onClick: () => onJump(childSource),
                }, textFor(ctx, 'task.jumpChild')) : null,
              ),
            )
          }),
        ) : waitingForChildren ? h('div', { className: 'gc-blockers', 'data-gc-blockers': 'waiting' },
          h('div', { className: 'gc-small', style: { fontWeight: 650 } }, textFor(ctx, 'task.blockedWaiting')),
        ) : null,
        runningDiscussions.length ? h('div', { className: 'gc-blockers', 'data-gc-running-discussions': runningDiscussions.length },
          h('div', { className: 'gc-small', style: { fontWeight: 650 } }, textFor(ctx, 'task.summaryDiscussion')),
          runningDiscussions.map(discussion => {
            const turns = discussion.turns ?? []
            const pending = turns.find(turn => turn.status === 'pending') ?? turns.at(-1)
            const turnMember = pending ? memberOf(channel, pending.memberId) : null
            const turnNumber = pending?.number ?? turns.length
            const turnTask = pending?.taskId ? (channel.tasks ?? []).find(row => row.id === pending.taskId) : null
            return h('div', { key: discussion.id, className: 'gc-blocker', 'data-gc-running-discussion': discussion.id },
              h('div', { className: 'gc-small' }, textFor(ctx, 'task.blockedDiscussion', {
                turn: turnNumber, member: turnMember?.name || '成员', status: pending ? statusLabel(pending.status) : '—',
              })),
              h('div', { className: 'gc-small', style: { marginTop: 2 } }, discussion.topic || '—'),
              h('div', { className: 'gc-task-actions' },
                onOpenTask && turnTask ? h('button', {
                  type: 'button', className: 'gc-button',
                  onClick: () => onOpenTask(turnTask.id),
                }, textFor(ctx, 'task.openChild')) : null,
                onJump && turnTask && (turnTask.sourceId || turnTask.requestId) ? h('button', {
                  type: 'button', className: 'gc-link gc-small',
                  onClick: () => onJump(turnTask.sourceId || turnTask.requestId),
                }, textFor(ctx, 'task.jumpChild')) : null,
              ),
            )
          }),
        ) : null,
        summaryRelevant ? h('div', {
          className: canSummarize ? 'gc-small' : 'gc-error gc-small',
          'data-gc-summary': canSummarize ? 'ready' : 'blocked', style: { marginTop: 4 },
        }, canSummarize ? textFor(ctx, 'task.canSummarize')
          : `${textFor(ctx, 'task.cannotSummarize')}：${summaryReasons.join('；')}`) : null,
        request
          ? h('div', { className: 'gc-small', style: { marginTop: 4 } }, `原需求（${request.author?.name || '成员'}${timeLabel(request.at) ? ` · ${timeLabel(request.at)}` : ''}）：${request.text}`)
          : h('div', { className: 'gc-small', style: { marginTop: 4 } }, '原需求已不在当前记录中'),
        source && source.id !== request?.id
          ? h('div', { className: 'gc-small', style: { marginTop: 4 } }, `交办来源（${source.author?.name || '成员'}）：${source.text}`)
          : null,
        result ? h('div', { className: 'gc-small', style: { marginTop: 5 } }, `公开结果（${result.author?.name || '成员'}）：${result.text}`) : null,
        internalResult?.text ? h('div', { className: 'gc-task-detail', style: { marginTop: 5 } }, internalResult.text) : null,
        taskFiles.length && onOpenFile ? h('section', { className: 'gc-task-files', 'aria-label': '成果文件' },
          h('strong', { className: 'gc-small' }, '成果文件'),
          h(MessageFiles, { ctx, cwd, files: taskFiles, onOpen: onOpenFile }),
        ) : null,
        question && (task.status !== 'waiting' || question.closedByTransfer) ? h('div', { className: 'gc-small', style: { marginTop: 5 } },
          `${question.closedByTransfer ? '提问已因移交关闭' : '成员提问'}：${question.text}`) : null,
        answerRows.length ? h('div', { className: 'gc-small', style: { marginTop: 5 } }, `你的答复：${answerRows.map(row => row.text).join('；')}`) : null,
        attempts.length ? h('details', { className: 'gc-attempts', open: CLOSED_STATUS.includes(task.status) || undefined },
          h('summary', { className: 'gc-small' }, `每次尝试（${attempts.length}）`),
          attempts.map((attempt, index) => h('div', { key: `${attempt.noticeId ?? 'legacy'}-${index}`, className: 'gc-attempt' },
            h('div', { className: 'gc-small' },
              `第 ${index + 1} 次${attempt.turn !== null ? ` · 会话轮次 ${attempt.turn}` : ' · 轮次未记录'}`,
              attempt.tool ? ` · ${toolLabel[attempt.tool] ?? attempt.tool}` : ' · 交付方式未记录',
              attempt.memberName ? ` · 交给 ${attempt.memberName}` : '',
              attempt.at ? ` · ${timeLabel(attempt.at)}` : attempt.message ? ` · ${timeLabel(attempt.message.at)}` : '',
              attempt.endedAt ? ` → ${timeLabel(attempt.endedAt)}` : '',
              attempt.status ? ` · ${statusLabel(attempt.status)}` : '',
            ),
            attempt.reason ? h('div', { className: 'gc-error gc-small' }, attempt.reason) : null,
            attempt.message ? h('div', { className: 'gc-small', style: { marginTop: 3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, attempt.message.text) : null,
            attempt.child ? h('div', { className: 'gc-small', style: { marginTop: 3 } }, `子任务 ${attempt.child.id.slice(0, 8)} · ${statusLabel(attempt.child.status)}`) : null,
            attempt.actions?.map((action, actionIndex) => {
              const actionMessage = messageOf(channel, action.resultId || action.questionId || action.assignmentId)
              const child = action.childTaskId ? channel.tasks.find(row => row.id === action.childTaskId) : null
              const discussion = action.discussionId ? channel.discussions?.find(item => item.id === action.discussionId) : null
              return h('div', { key: action.callId || actionIndex, className: 'gc-small', style: { marginTop: 3 } },
                `${toolLabel[action.tool] || action.tool || '频道操作'}${timeLabel(action.at) ? ` · ${timeLabel(action.at)}` : ''}`,
                actionMessage ? ` · ${actionMessage.text}` : '',
                child ? ` · 子任务 ${child.id.slice(0, 8)}（${statusLabel(child.status)}）` : '',
                discussion ? ` · 讨论 ${discussion.topic}` : '',
              )
            }),
          )),
        ) : h('p', { className: 'gc-small' }, emptyAttemptsText(channel, task)),
        Array.isArray(task.history) && task.history.length ? h('div', { className: 'gc-lineage' },
          h('strong', { className: 'gc-small' }, `任务操作记录（${task.history.length}）`),
          task.history.map((entry, index) => h('div', {
            key: `${entry.kind}-${entry.at ?? index}`, className: 'gc-small', style: { marginTop: 4 },
          }, `${entry.kind === 'retry' ? textFor(ctx, 'task.resend') : entry.kind === 'pause' ? textFor(ctx, 'task.pause') : entry.kind === 'cancel' ? '取消' : entry.kind || '操作'}${timeLabel(entry.at) ? ` · ${timeLabel(entry.at)}` : ''}${entry.reason ? ` · ${entry.reason}` : ''}`)),
        ) : null,
        h(HandoffChain, { ctx, channel, task, onOpenTask, onJump }),
        (channel.discussions ?? []).filter(item => item.taskId === task.id).map(item => h(DiscussionDetails, {
          key: item.id, ctx, channel, discussion: item,
        })),
        h('div', { className: 'gc-task-actions' },
          retryable && stoppedAttempt(task) ? h('span', { className: 'gc-small' }, textFor(ctx, 'watch.note')) : null,
          retryable ? h('button', {
            type: 'button', className: 'gc-button', disabled: busy || stopping,
            onClick: () => { void run({ op: 'retry', taskId: task.id, noticeId: task.attempts?.at(-1)?.noticeId ?? null }) },
          }, structural ? '重试任务' : textFor(ctx, stoppedAttempt(task) ? 'watch.action' : 'task.resend')) : null,
          stopping ? h('span', { className: 'gc-small', role: 'status' }, textFor(ctx, 'task.stopping')) : null,
          ACTIVE_STATUS.includes(task.status) ? h(React.Fragment, null,
            h('input', {
              className: 'gc-input', placeholder: textFor(ctx, 'cancel.reason'),
              value: cancelReasons[task.id] ?? '', disabled: busy,
              onChange: event => setCancelReason(task.id, event.target.value),
            }),
            h('button', {
              type: 'button', className: 'gc-button gc-active', disabled: busy,
              title: textFor(ctx, 'cancel.note'),
              onClick: () => { void cancel() },
            }, textFor(ctx, 'cancel.send')),
            !task.treeRootId && transferMembers.length ? h(React.Fragment, null,
              h('select', {
                className: 'gc-select', style: { width: 150 }, value: transferTarget, disabled: busy,
                title: textFor(ctx, 'task.transfer'),
                onChange: event => setTransferTarget(event.target.value),
              }, [h('option', { key: 'none', value: '' }, textFor(ctx, 'task.transfer')), ...transferMembers.map(member => h('option', {
                key: member.id, value: member.id,
              }, member.name))]),
              h('input', {
                className: 'gc-input', placeholder: textFor(ctx, 'task.transferReason'),
                value: transferReason, disabled: busy,
                onChange: event => setTransferReason(event.target.value),
              }),
              h('button', {
                type: 'button', className: 'gc-button', disabled: busy || stopping || !transferTarget,
                onClick: async () => {
                  if (await run({ op: 'transfer', taskId: task.id, memberId: transferTarget, ...(transferReason.trim() ? { reason: transferReason.trim() } : {}) })) {
                    setTransferTarget('')
                    setTransferReason('')
                  }
                },
              }, textFor(ctx, 'task.transferSend')),
            ) : null,
          ) : null,
          task.status === 'cancelled' && channel.rulesVersion === 3 ? h('button', {
            type: 'button', className: 'gc-button', disabled: busy,
            title: '仅在你明确指示下恢复原任务',
            onClick: () => { void run({ op: 'resume-cancelled', taskId: task.id }) },
          }, textFor(ctx, 'cancel.resume')) : null,
          ctx && memberOf(channel, task.memberId)?.sessionId && !memberOf(channel, task.memberId).sessionDeletedAt ? h('button', {
            type: 'button', className: 'gc-link gc-small',
            onClick: () => ctx.uiWorkspace.openSession(memberOf(channel, task.memberId).sessionId),
          }, textFor(ctx, 'task.openSession')) : null,
          task.requestId && onJump ? h('button', {
            type: 'button', className: 'gc-link gc-small',
            onClick: () => onJump(task.requestId),
          }, '跳回原需求') : null,
          onJump && task.sourceId && task.sourceId !== task.requestId ? h('button', {
            type: 'button', className: 'gc-link gc-small',
            onClick: () => onJump(task.sourceId),
          }, '跳回交办消息') : null,
          onJump && task.resultId ? h('button', {
            type: 'button', className: 'gc-link gc-small',
            onClick: () => onJump(task.resultId),
          }, '跳回公开结果') : null,
        ),
      )
    }

    function useTaskTreeState({ tree, taskJump, archived }) {
      const [collapsed, setCollapsed] = React.useState(false)
      const [expanded, setExpanded] = React.useState({})
      const [branches, setBranches] = React.useState({})
      const [closedGroups, setClosedGroups] = React.useState({})
      const [turnsOpen, setTurnsOpen] = React.useState({})
      const rootRef = React.useRef(null)
      const jumpRef = React.useRef(null)
      const waiting = archived ? undefined : [...tree.byId.values()].find(row =>
        row.status === 'waiting' && (row.pendingQuestionId || row.questionId))

      const reveal = (id, openDetails = true) => {
        const path = tree.path(id)
        if (!path.length) return null
        const ancestors = Object.fromEntries(path.slice(0, -1).map(taskId => [taskId, true]))
        const taskId = path.at(-1)
        if (openDetails) setExpanded(current => ({ ...current, [taskId]: true }))
        setBranches(current => ({ ...current, ...ancestors }))
        setClosedGroups(current => ({ ...current, ...Object.fromEntries(path.slice(0, -1).flatMap((ancestor, index) =>
          tree.active.has(path[index + 1]) ? [] : [[ancestor, true]])) }))
        setCollapsed(false)
        if (id !== taskId) setTurnsOpen(current => ({ ...current, [taskId]: true }))
        return taskId
      }

      React.useEffect(() => {
        if (waiting) reveal(waiting.id, false)
      }, [waiting?.id])

      React.useLayoutEffect(() => {
        if (!taskJump || taskJump.archived !== archived || jumpRef.current === taskJump) return
        const id = reveal(taskJump.id)
        if (!id) return
        jumpRef.current = taskJump
        const frame = requestAnimationFrame(() => {
          const element = document.getElementById((archived ? 'gc-history-task-' : 'gc-task-') + id)
          if (!element || !rootRef.current?.contains(element)) return
          element.scrollIntoView({ block: 'nearest' })
          element.querySelector('.gc-tree-title')?.focus({ preventScroll: true })
        })
        return () => cancelAnimationFrame(frame)
      }, [taskJump, archived])

      const toggle = set => id => set(current => ({ ...current, [id]: !current[id] }))
      return {
        rootRef, collapsed, setCollapsed, expanded, branches, closedGroups, turnsOpen,
        toggleDetail: toggle(setExpanded), toggleBranch: toggle(setBranches),
        toggleClosed: toggle(setClosedGroups), toggleTurns: toggle(setTurnsOpen),
      }
    }

    function revisionLabel(ctx, item) {
      return textFor(ctx, item.confirmedAt ? 'follow.confirmed' : item.receivedAt ? 'follow.received' : 'follow.saved')
    }

    function quoteTasks(channel, item) {
      if (!item || !channel.leaderId || channel.rulesVersion !== 3) return []
      return channel.tasks.filter(task => {
        if (!ACTIVE_STATUS.includes(task.status)) return false
        if (item.planned) return item.taskId === task.id
        if (item.kind === 'assignment') return task.sourceId === item.id
        if (item.taskId) return item.taskId === task.id
        return task.sourceId === item.id && !task.parentId || task.resultId === item.id || task.questionId === item.id
      })
    }

    function QuoteDialog({ ctx, channel, source, allMembers, run, error, busy, onClose }) {
      const t = (key, params) => textFor(ctx, 'quote.' + key, params)
      const tasks = quoteTasks(channel, source)
      const [mode, setMode] = React.useState(tasks.length ? 'thread' : 'new')
      const [taskId, setTaskId] = React.useState(tasks.length === 1 ? tasks[0].id : '')
      const [draft, setDraft] = React.useState('')
      const token = React.useRef(null)
      const section = React.useRef(null)
      const title = React.useId()
      const dismiss = () => { if (!busy && (!draft.trim() || window.confirm(t('discard')))) onClose() }
      React.useLayoutEffect(() => {
        const node = section.current
        node.showModal()
        node.querySelector('textarea')?.focus()
        return () => node.close()
      }, [])
      const members = activeMembers(channel)
      const thread = mode === 'thread'
      const selected = tasks.find(task => task.id === taskId)
      const text = draft.trim()
      const blocked = busy || !source || !text || (thread && !selected) || !members.length
        || (!thread && !channel.leaderId && !previewDelivery(text, members, channel.leaderId, channel.rulesVersion === 3, allMembers).recipients.length)
      const send = async () => {
        if (blocked) return
        const args = { text, quoteId: source.id, ...(thread ? { op: 'thread', taskId }
          : { op: 'post', targets: [], ...(allMembers ? { allMembers: true } : {}) }) }
        const key = JSON.stringify(args)
        if (token.current?.key !== key) token.current = { key, id: crypto.randomUUID() }
        if (await run({ ...args, id: token.current.id })) {
          ctx.contextMenus.notify(t(thread ? 'threadDone' : 'newDone'), true)
          onClose()
        }
      }
      const body = source?.text || ''
      return h('dialog', { className: 'gc-modal gc-quote-dialog', 'aria-labelledby': title, ref: section,
          onCancel: event => { event.preventDefault(); dismiss() },
        },
          h('div', { className: 'gc-modal-head' }, h('h2', { className: 'gc-title', id: title }, t('title') + ' · ' + channel.name)),
          source ? h('div', { className: 'gc-quote-preview', tabIndex: 0 }, h('strong', null, source.author?.name || '成员'),
            ' · ', body ? body.slice(0, 1200) + (body.length > 1200 ? '…' : '') : t('files')) : h('p', { className: 'gc-error' }, t('lost')),
          h('p', { className: 'gc-small' }, t('context')),
          h(ChoiceRow, { label: t('type'), value: mode, disabled: busy, onPick: setMode,
            options: [...(tasks.length || thread ? [{ value: 'thread', name: textFor(ctx, 'follow.thread') }] : []), { value: 'new', name: t('new') }] }),
          thread && tasks.length > 0 ? h('label', { className: 'gc-stack' }, t('task'), h('select', {
            className: 'gc-select', disabled: busy, value: selected?.id || '', onChange: e => setTaskId(e.target.value),
          }, h('option', { value: '', disabled: true }, t('pick')), tasks.map(task => h('option', { key: task.id, value: task.id },
            [memberOf(channel, task.memberId)?.name, statusLabel(task.status), task.id.slice(0, 8)].filter(Boolean).join(' · '))))) : null,
          thread ? h('div', { className: 'gc-small' }, textFor(ctx, 'follow.public'))
            : !tasks.length ? h('div', { className: 'gc-small' }, t('closed')) : null,
          thread && !selected && (taskId || !tasks.length) ? h('div', { className: 'gc-error', role: 'alert' }, t('stale')) : null,
          source?.kind === 'question' && h('p', { className: 'gc-small' }, t('question')),
          h('label', { className: 'gc-stack' }, t('input'), h('textarea', {
            className: 'gc-input', value: draft, 'data-gc-initial-focus': '', disabled: busy, rows: 4, maxLength: 8000,
            onChange: e => setDraft(e.target.value),
          })),
          !thread && (allMembers ? h('strong', { className: 'gc-error' }, t('broadcast', { count: members.length }))
            : h(DeliveryHint, { ctx, draft, members, leaderId: channel.leaderId, continuous: channel.rulesVersion === 3, allMembers: false, hideShortcut: true })),
          error ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
          h('div', { className: 'gc-modal-actions' },
            h('button', { className: 'gc-button', type: 'button', disabled: busy, onClick: dismiss }, textFor(ctx, 'channel.cancel')),
            h('button', { className: 'gc-button gc-primary', type: 'button', disabled: blocked, onClick: send },
              thread ? textFor(ctx, 'follow.post') : t('send'))),
        )
    }

    function TaskFollow({ ctx, task, channel, editor, close, run, busy }) {
      const [draft, setDraft] = React.useState('')
      const [action, setAction] = React.useState('append')
      const [priority, setPriority] = React.useState(task.priority ?? 0)
      const token = React.useRef(null)
      const discussion = editor.mode === 'thread'
      const form = React.useRef(null)
      React.useLayoutEffect(() => {
        const element = form.current
        element.querySelector('textarea,select')?.focus({ preventScroll: true })
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }, [])
      const stale = discussion ? !channel.leaderId : editor.version !== (task.taskVersion ?? 1) || Boolean(memberOf(channel, task.memberId)?.sessionDeletedAt)
      const label = key => textFor(ctx, 'follow.' + key)
      const priorityMode = !discussion && action === 'priority'
      const send = async () => {
        if (busy || stale) return
        const payload = discussion ? { op: 'thread', taskId: task.id, text: draft.trim() }
          : { op: 'revise', channel_id: channel.id, task_id: task.id, member_id: task.memberId, version: editor.version, action,
            ...(priorityMode ? { priority } : { instruction: draft.trim() }) }
        const key = JSON.stringify(payload)
        if (token.current?.key !== key) token.current = { id: crypto.randomUUID(), key }
        if (await run({ ...payload, [discussion ? 'id' : 'operation_id']: token.current.id })) close()
      }
      return h('div', { className: 'gc-follow gc-stack', ref: form },
        h('strong', null, discussion ? label('public') : textFor(ctx, 'follow.target', { version: editor.version, name: memberOf(channel, task.memberId)?.name })),
        !discussion ? h('div', { className: 'gc-task-actions' },
          h('select', { className: 'gc-select', 'aria-label': label('revise'), value: action, disabled: busy || stale,
            onChange: e => setAction(e.target.value) }, ['append','replace',...(task.status === 'queued' ? ['priority'] : [])]
              .map(key => h('option', { key, value: key }, label(key)))),
          priorityMode ? h('select', { className: 'gc-select', 'aria-label': label('priority'), value: priority,
            disabled: busy || stale, onChange: e => setPriority(Number(e.target.value)) },
            ['high','normal','low'].map((key,i) => h('option', { key, value: 1-i }, label(key)))) : null) : null,
        !priorityMode ? h('textarea', { rows: 2, className: 'gc-input', 'aria-label': label(discussion ? 'threadLabel' : action),
          value: draft, maxLength: 8000, disabled: busy || stale, onChange: e => setDraft(e.target.value) }) : null,
        h('div', { className: 'gc-task-actions' },
          h('button', { type: 'button', className: 'gc-button gc-primary', onClick: send,
            disabled: busy || stale || (priorityMode ? task.status !== 'queued' : !draft.trim()) }, label(discussion ? 'post' : 'save')),
          h('button', { type: 'button', className: 'gc-button', onClick: close, disabled: busy }, label('close')),
          h('span', { className: 'gc-small', role: 'status' }, label(stale ? 'changed' : 'fresh'))))
    }

    function TaskTreeRow({ task, tree, treeUi, detailProps, archived, now, depth = 0 }) {
      const { ctx, channel, busy } = detailProps
      const [editor, setEditor] = React.useState(null)
      const canFollow = !archived && channel.rulesVersion === 3 && ACTIVE_STATUS.includes(task.status)
      const deletedOwner = memberOf(channel, task.memberId)?.sessionDeletedAt
      const editable = canFollow && !deletedOwner && !task.discussionId && !task.planningStage && !['request','discussion','submission'].includes(task.kind)
      const change = task.revisions?.findLast(r => ['replace','append'].includes(r.action))
      const follow = mode => h('button', { type: 'button', className: 'gc-button', disabled: busy, 'aria-expanded': editor?.mode === mode,
        onClick: () => setEditor(editor?.mode === mode ? null : { mode, version: task.taskVersion ?? 1 }) }, textFor(ctx, 'follow.' + mode))
      const history = archived && detailProps.history
      const allChildren = tree.children.get(task.id) ?? []
      const children = history?.visible ? allChildren.filter(child => history.visible.has(child.id)) : allChildren
      const active = archived ? children : children.filter(child => tree.active.has(child.id))
      const ended = archived ? [] : children.filter(child => !tree.active.has(child.id))
      const open = history?.matches ? !history.folded.has(task.id) : Boolean(treeUi.branches[task.id])
      const details = Boolean(treeUi.expanded[task.id])
      const showEnded = Boolean(treeUi.closedGroups[task.id])
      const goal = taskGoal(channel, task)
      const id = (archived ? 'gc-history-task-' : 'gc-task-') + task.id
      const owner = memberOf(channel, task.memberId)?.name
      const rowKind = task.planningStage === 'speech' ? '讨论发言 ' + task.planningTurn
        : task.planningStage === 'confirm' ? '确认分工' : taskKindLabels[task.kind]
      const progress = submissionProgress(tree, task)
      const waits = task.status === 'paused' && !task.error && task.blockedBy?.length
      const status = !archived && (waits || CLOSED_STATUS.includes(task.status) && tree.active.has(task.id))
        ? (task.kind === 'submission' ? '等待结果' : '等待前置工作')
          : task.status === 'paused' && deletedOwner ? textFor(ctx, 'source.paused')
          : task.status === 'paused' && task.manualPause ? textFor(ctx, task.manualPause.by === 'leader' ? 'follow.pause' : 'task.manuallyPaused')
          : task.waitingForChildren ? textFor(ctx, 'current.children') : statusLabel(task.status)
      const suspected = task.status === 'delivering' && suspectedActivity(detailProps.activities?.get(task.noticeId), now)
      const discussion = (channel.discussions ?? []).find(item => item.taskId === task.id)
      const timing = archived ? null : taskTiming(channel, task, attemptsOf(channel, task), now)
      const running = task.status === 'delivering' && timing?.hasExecution
      const duration = running ? timing.executedMs : timing?.waitingMs
      const stamp = archived ? timeLabel(history?.times.get(task.id) ?? taskTime(channel, task)) : ''
      const mode = archived ? 'history' : 'active'
      const branch = child => h(TaskTreeRow, {
        key: child.id, task: child, tree, treeUi, detailProps, archived, now, depth: depth + 1,
      })

      return h('section', {
        className: archived ? 'gc-history-row gc-tree-row' : 'gc-strip-item gc-tree-row',
        id, 'data-gc-task': archived ? undefined : task.id, 'data-gc-history-task': archived ? task.id : undefined,
        'data-gc-tree-depth': depth, 'data-task-status': task.status,
      },
        h('div', { className: 'gc-tree-head' },
          h('div', { className: 'gc-tree-heading' },
            h('h4', { className: 'gc-tree-title' + (archived ? ' gc-history-title' : ''), tabIndex: -1, title: goal }, goal),
            h('div', { className: 'gc-tree-info' },
              history?.matches?.has(task.id) && h('span', { className: 'gc-badge gc-history-hit' }, textFor(ctx, 'history.match')),
              h('span', { className: 'gc-dot', style: { background: statusTone(task.status) } }),
              h('span', { className: 'gc-small' }, [history?.labels?.get(task.memberId) || owner, rowKind].filter(Boolean).join(' · ') || '成员'),
              h('span', { className: 'gc-badge gc-task-status', 'data-status': task.status }, status),
              task.taskVersion ? h('span', { className: 'gc-badge gc-version' }, `v${task.taskVersion}`, change ? ' · ' + revisionLabel(ctx, change) : '') : null,
              task.priority && task.status === 'queued' ? h('span', { className: 'gc-badge' }, textFor(ctx, task.priority > 0 ? 'follow.high' : 'follow.low')) : null,
              task.status === 'paused' && task.attempts?.at(-1)?.beforeInbox ? h('span', { className: 'gc-badge' }, textFor(ctx, 'follow.unsent')) : null,
              suspected ? h('span', { className: 'gc-badge gc-suspect', 'data-gc-suspect': 'task' },
                textFor(ctx, 'activity.suspected')) : null,
              progress ? h('span', { className: 'gc-badge', 'data-gc-submission-progress': progress }, progress) : null,
              stamp ? h('span', { className: 'gc-small' }, stamp) : null,
              task.cancellation ? h('span', { className: 'gc-badge' }, textFor(ctx, 'cancel.byUser')) : null,
              duration != null ? h('span', { className: 'gc-badge', 'data-gc-duration': running ? 'executed' : 'waiting' },
                textFor(ctx, running ? 'task.executedFor' : 'task.waitingFor', { duration: durationLabel(duration, ctx) })) : null,
            ),
          ),
          h('div', { className: 'gc-tree-actions' },
            canFollow && channel.leaderId ? follow('thread') : null,
            editable ? follow('revise') : null,
            canFollow && task.status === 'paused' && task.manualPause?.by === 'leader' ? h('button', { type: 'button', className: 'gc-button', disabled: busy,
              onClick: () => { void detailProps.run({ op: 'pause', taskId: task.id, noticeId: null }) } }, textFor(ctx, 'follow.keep')) : null,
            children.length ? h('button', {
              type: 'button', className: 'gc-button', 'aria-expanded': open,
              'aria-controls': id + '-branches', onClick: () => history?.matches ? history.toggle(task.id) : treeUi.toggleBranch(task.id),
            }, open ? '收起子任务' : '展开子任务') : null,
            !archived && (task.status === 'delivering' || task.status === 'queued') ? h('button', {
              type: 'button', className: 'gc-button', disabled: busy,
              onClick: () => { void detailProps.run({ op: 'pause', taskId: task.id, noticeId: task.noticeId ?? null }) },
            }, textFor(ctx, 'task.pause')) : null,
            !archived && discussion ? h('button', {
              type: 'button', className: 'gc-button', 'aria-expanded': Boolean(treeUi.turnsOpen[task.id]),
              onClick: () => treeUi.toggleTurns(task.id),
            }, textFor(ctx, treeUi.turnsOpen[task.id] ? 'discussion.collapse' : 'discussion.expand')) : null,
            h('button', {
              type: 'button', className: 'gc-button', disabled: busy, 'aria-expanded': details,
              'aria-controls': id + '-details', onClick: () => treeUi.toggleDetail(task.id),
            }, archived ? (details ? '收起' : '展开记录') : (details ? '收起详情' : '展开详情')),
          ),
        ),
        editor && canFollow ? h(TaskFollow, { key: channel.id + task.id + editor.mode, ctx, channel, task, editor, busy, run: detailProps.run, close: () => setEditor(null) }) : null,
        details && task.revisions?.length ? h('details', { className: 'gc-revisions' }, h('summary', null, textFor(ctx, 'follow.history')),
          h('p', null, task.originalInstruction ?? task.instruction), task.revisions.map(item => h('p', { key: item.key },
            `v${item.version} · ${item.by.name} · ${textFor(ctx, 'follow.' + item.action)} · ${timeLabel(item.at)}`,
            item.instruction ? ` · ${revisionLabel(ctx,item)}\n${item.instruction}` : item.priority != null ? ` · ${item.priority}` : ''))) : null,
        open && children.length ? h('div', { className: 'gc-tree-branches', id: id + '-branches', 'data-depth': depth },
          active.map(branch),
          ended.length ? h('button', {
            type: 'button', className: 'gc-link gc-small gc-tree-ended-toggle',
            'aria-expanded': showEnded, onClick: () => treeUi.toggleClosed(task.id),
          }, (showEnded ? '收起已结束子任务 ' : '已结束子任务 ') + ended.length) : null,
          showEnded ? ended.map(branch) : null,
        ) : null,
        treeUi.turnsOpen[task.id] && discussion && !details ? h(DiscussionDetails, { ctx, channel, discussion }) : null,
        !archived && stoppedAttempt(task) ? h('div', { className: 'gc-watch gc-small', role: 'status' },
          h('strong', null, textFor(ctx, 'watch.label')), textFor(ctx, 'watch.reason', stoppedAttempt(task))) : null,
        !archived ? h(TaskAnswer, { ...detailProps, task }) : null,
        details ? h('div', { className: 'gc-tree-detail', id: id + '-details', 'data-gc-tree-detail': mode },
          h(TaskDetail, { ...detailProps, task }),
        ) : null,
      )
    }

    function TaskDock(props) {
      const { tree, onOpenHistory, taskJump } = props
      const treeUi = useTaskTreeState({ tree, taskJump, archived: false })
      const ordered = tree.activeRoots.slice().sort((left, right) => {
        const priority = row => ACTIVE_STATUS.includes(row.status) ? ACTIVE_STATUS.indexOf(row.status) : ACTIVE_STATUS.length
        return priority(left) - priority(right) || (left.status === 'queued' ? queueOrder(left, right) : 0)
      })
      const now = useNow(ordered.length > 0)
      const suspected = (props.channel.tasks ?? []).some(task => task.status === 'delivering'
        && suspectedActivity(props.activities.get(task.noticeId), now))
      return h('div', {
        ref: treeUi.rootRef, className: 'gc-strip', role: 'region', 'aria-label': '频道任务', 'data-active': Boolean(ordered.length),
      },
        h('div', { className: 'gc-strip-head' },
          h('div', { className: 'gc-strip-counts' },
            h('strong', null, '进行中任务 ' + ordered.length),
            props.channel.tasks.some(stoppedAttempt) ? h('span', { className: 'gc-badge gc-suspect' }, textFor(props.ctx, 'watch.label')) : null,
            ordered.length ? h('span', { className: 'gc-small' }, statusSummary(ordered)) : null,
            suspected ? h('span', { className: 'gc-badge gc-suspect', 'data-gc-suspect': 'task-list' },
              textFor(props.ctx, 'activity.suspected')) : null,
          ),
          h('div', { className: 'gc-strip-actions' },
            h('button', { type: 'button', className: 'gc-button', 'aria-haspopup': 'dialog', onClick: () => onOpenHistory(false) }, textFor(props.ctx, 'history.tasks')),
            h('button', { type: 'button', className: 'gc-button', 'aria-haspopup': 'dialog', onClick: () => onOpenHistory(true) }, textFor(props.ctx, 'history.results')),
            ordered.length ? h('button', {
              type: 'button', className: 'gc-button', 'aria-expanded': !treeUi.collapsed,
              onClick: () => treeUi.setCollapsed(current => !current),
            }, treeUi.collapsed ? '展开进行中任务' : '收起') : null,
          ),
        ),
        ordered.length > 0 && !treeUi.collapsed ? h('div', { className: 'gc-strip-list', 'data-gc-task-root-list': '' },
          ordered.map(task => h(TaskTreeRow, { key: task.id, task, tree, treeUi, detailProps: props, archived: false, now })),
        ) : null,
      )
    }

    // Search only the visible timeline projection. No session, task metadata,
    // attachment content, private notes or hidden discussion history is indexed.
    const searchableKinds = ['message', 'assignment', 'result', 'question', 'answer', 'thread']
    function publicSearchRows(rows, removedIds) {
      const authors = new Map(), messages = []
      for (let i = rows.length - 1; i >= 0; i--) {
        const item = rows[i]
        if (!item?.id || !searchableKinds.includes(item.kind)) continue
        const source = item.author
        const role = item.transferFromTaskId ? 'transfer' : source?.kind === 'user' ? 'user' : 'member'
        const key = role !== 'member' ? role : source?.id ? 'id:' + source.id : 'name:' + (source?.name ?? '')
        const name = role === 'member' ? source?.name : null
        if (!authors.has(key)) authors.set(key, { key, name, role, removed: role === 'member' && removedIds.has(source?.id) })
        messages.push({ id: item.id, kind: item.kind, key, name, at: item.at, text: typeof item.text === 'string' ? item.text : '' })
      }
      return { authors, messages }
    }

    function searchPublicMessages(messages, keyword, author, kind, limit) {
      const term = keyword.trim()
      const pattern = term ? new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu') : null
      const hits = []
      let total = 0
      for (const row of messages) {
        if ((author && row.key !== author) || (kind && row.kind !== kind)) continue
        const at = pattern ? row.text.search(pattern) : 0
        if (at < 0) continue
        total++
        if (hits.length >= limit) continue
        let left = Math.max(0, at - 34), right = Math.min(row.text.length, at + Math.max(term.length + 56, 96))
        if (left && /[\udc00-\udfff]/u.test(row.text[left])) left--
        if (right < row.text.length && /[\udc00-\udfff]/u.test(row.text[right])) right++
        hits.push({ row, before: (left ? '…' : '') + row.text.slice(left, at), match: row.text.slice(at, at + term.length),
          after: row.text.slice(at + term.length, right) + (right < row.text.length ? '…' : '') })
      }
      return { total, hits }
    }

    function ChannelSearch({ ctx, channel, rows, onClose, onJump }) {
      const dialog = React.useRef(null), input = React.useRef(null), results = React.useRef(null)
      const titleId = React.useId(), page = 30
      const [query, setQuery] = React.useState('')
      const [author, setAuthor] = React.useState('')
      const [kind, setKind] = React.useState('')
      const [limit, setLimit] = React.useState(page)
      const nextResult = React.useRef(null)
      const t = (key, params) => textFor(ctx, 'search.' + key, params)
      const { messages, authors } = React.useMemo(() => publicSearchRows(rows,
        new Set(channel.members.filter(m => m.removedAt).map(m => m.id))), [rows, channel.members])
      const { total, hits } = React.useMemo(() => searchPublicMessages(messages, query, author, kind, limit),
        [messages, query, author, kind, limit])
      const label = (entry, name = entry.name) => (name || t(entry.role)) + (entry.removed ? ` · ${t('removed')}` : '')
      const optionLabel = entry => {
        const chars = Array.from(entry.name || t(entry.role))
        return label(entry, chars.length > 45 ? chars.slice(0, 27).join('') + '…' + chars.slice(-15).join('') : chars.join(''))
      }
      React.useLayoutEffect(() => {
        if (nextResult.current == null) return
        results.current.children[nextResult.current]?.focus({ preventScroll: true })
        nextResult.current = null
      }, [limit])
      React.useLayoutEffect(() => {
        const node = dialog.current
        node.showModal()
        input.current.focus()
        return () => node.close()
      }, [])
      const filter = (setter, value) => {
        setter(value)
        setLimit(page)
        results.current.scrollTop = 0
      }
      const clear = () => {
        setAuthor(''); setKind(''); filter(setQuery, '')
        input.current.focus()
      }
      return h('dialog', { ref: dialog, className: 'gc-search-dialog', 'aria-labelledby': titleId,
        onCancel: event => { event.preventDefault(); onClose() },
      },
        h('div', { className: 'gc-row' },
          h('h2', { className: 'gc-title', id: titleId, title: channel.name }, t('title') + ' · ' + channel.name),
          h('button', { className: 'gc-button', type: 'button', onClick: onClose }, t('close')),
        ),
        h('input', { className: 'gc-input', ref: input, type: 'text', autoComplete: 'off', maxLength: 120,
          placeholder: t('keyword'), 'aria-label': t('keyword'), value: query, onChange: event => filter(setQuery, event.target.value) }),
        h('div', { className: 'gc-search-filters' },
          h('select', { className: 'gc-select', value: author, 'aria-label': t('author'),
            title: authors.has(author) ? label(authors.get(author)) : t('author'), onChange: event => filter(setAuthor, event.target.value) },
            h('option', { value: '' }, t('allAuthors')),
            [...authors.values()].map(entry => h('option', { key: entry.key, value: entry.key, title: label(entry) }, optionLabel(entry)))),
          h('select', { className: 'gc-select', value: kind, 'aria-label': t('type'), onChange: event => filter(setKind, event.target.value) },
            h('option', { value: '' }, t('allKinds')),
            searchableKinds.map(value => h('option', { key: value, value }, t(value)))),
          h('button', { className: 'gc-button', type: 'button', disabled: !query && !author && !kind, onClick: clear }, t('clear')),
        ),
        h('div', { role: 'status', className: 'gc-small' }, t('count', { total })),
        h('div', { className: 'gc-search-results', ref: results },
          !total && h('p', null, t('none')),
          hits.map(({ row, before, match, after }) => {
            const by = label(authors.get(row.key), row.name)
            return h('button', { type: 'button', className: 'gc-link', key: row.id,
              onClick: () => { dialog.current.close(); onClose(); onJump(row.id) },
            },
              h('span', null, h('bdi', { title: by }, by), h('span', { className: 'gc-badge' }, t(row.kind)),
                h('span', { className: 'gc-small' }, timeLabel(row.at))),
              h('span', null, before, match && h('mark', null, match), after || (!row.text ? t('files') : null)),
            )
          }),
          total > hits.length && h('button', { className: 'gc-button', type: 'button',
            onClick: () => { nextResult.current = hits.length; setLimit(current => current + page) } }, t('more', { count: total - hits.length })),
        ),
      )
    }

    function historySince(range, now) {
      const days = { today: 1, week: 7, month: 30 }[range]
      if (!days) return null
      const date = new Date(now)
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - days + 1)
      return date.getTime()
    }

    function historyMemberLabels(members, removed) {
      const frequency = new Map(), labels = new Map()
      for (const m of members) frequency.set(m.name, (frequency.get(m.name) || 0) + 1)
      const order = new Map()
      for (const m of members) {
        const n = (order.get(m.name) || 0) + 1
        order.set(m.name, n)
        labels.set(m.id, [m.name, frequency.get(m.name) > 1 ? `#${n}` : '', m.removedAt ? removed : ''].filter(Boolean).join(' · '))
      }
      return labels
    }

    // Match all criteria on the same node, then add only its ancestors for
    // context. Never mutate the canonical tree used for jumps and task details.
    function archivedHistory(channel, tree, { member, status, since }) {
      const filtered = Boolean(member || status || since != null)
      const visible = filtered ? new Set() : null, matches = filtered ? new Set() : null
      const at = new Map(channel.messages.map(m => [m.id, m.at]))
      const times = new Map(), roots = []
      for (const root of tree.archivedRoots) {
        const stack = [root], nodes = []
        let latest = 0
        while (stack.length) {
          const node = stack.pop()
          nodes.push(node)
          for (const child of tree.children.get(node.id) ?? []) stack.push(child)
          let stamp = 0
          const add = value => { if (Number.isFinite(value)) stamp = Math.max(stamp, value) }
          add(node.at); add(node.cancellation?.at); add(node.handoff?.at)
          for (const id of [node.sourceId, node.requestId, node.questionId, node.resultId, node.assignmentId]) add(at.get(id))
          for (const id of node.answers ?? []) add(at.get(id))
          for (const group of [node.history, node.revisions, node.attempts, node.receipts]) {
            if (Array.isArray(group)) for (const entry of group) { add(entry?.at); add(entry?.endedAt) }
          }
          times.set(node.id, stamp || null)
          if ((member && node.memberId !== member) || (since != null && (!stamp || stamp < since))
            || (status && (node.status === 'completed' ? 'done' : node.status) !== status)) continue
          latest = Math.max(latest, stamp)
          matches?.add(node.id)
        }
        if (filtered) {
          for (let i = nodes.length - 1; i >= 0; i--) {
            const id = nodes[i].id
            if (matches.has(id) || tree.children.get(id)?.some(child => visible.has(child.id))) visible.add(id)
          }
          if (!visible.has(root.id)) continue
        }
        roots.push({ root, latest })
      }
      roots.sort((a, b) => b.latest - a.latest)
      return { roots: roots.map(entry => entry.root), visible, matches, times }
    }

    // Results are public result messages only. A request can have attachments,
    // and a task can contain internal work, neither is an extra public delivery.
    function publicDeliveries(channel, { member, format, since }) {
      const byResult = new Map(), byId = new Set(), seen = new Set(), paths = new Set()
      for (const task of channel.tasks) {
        byId.add(task.id)
        if (task.resultId) byResult.set(task.resultId, task.id)
      }
      const entries = []
      for (let i = channel.messages.length - 1; i >= 0; i--) {
        const m = channel.messages[i]
        if (m.kind !== 'result' || !m.id || seen.has(m.id) || (m.author?.kind && m.author.kind !== 'member')) continue
        const owner = m.author?.id ?? m.memberId
        if (member && owner !== member || since != null && (!Number.isFinite(m.at) || m.at < since)) continue
        const files = Array.isArray(m.files) ? [...new Set(m.files.filter(path => typeof path === 'string' && path.trim()))] : []
        if (format === 'withFiles' && !files.length || format === 'textOnly' && files.length) continue
        const text = typeof m.text === 'string' ? m.text : ''
        if (!text.trim() && !files.length) continue
        seen.add(m.id)
        for (const path of files) paths.add(path)
        entries.push({ id: m.id, at: m.at, owner, author: m.author?.name, text, files,
          taskId: byResult.get(m.id) ?? (byId.has(m.taskId) ? m.taskId : null) })
      }
      entries.sort((a, b) => (b.at || 0) - (a.at || 0))
      return { entries, files: paths.size }
    }

    function historyPage(entries, requested, target, size = 24) {
      const pages = Math.max(1, Math.ceil(entries.length / size))
      const index = requested == null && target ? entries.findIndex(item => item.id === target) : 0
      const page = Math.max(0, Math.min(pages - 1, requested ?? Math.floor(index / size)))
      return { pages, page, items: entries.slice(page * size, (page + 1) * size) }
    }

    function PublicDelivery({ ctx, channel, item, labels, cwd, onOpenFile, onJump, onOpenTask }) {
      const t = key => textFor(ctx, 'history.' + key)
      const current = labels.get(item.owner)
      const name = current && item.author && current !== item.author && !current.startsWith(item.author + ' · ')
        ? `${item.author} → ${current}` : current || item.author || textFor(ctx, 'search.member')
      const long = item.text.length > 400 || item.text.split('\n', 9).length > 8
      return h('article', { className: 'gc-history-row gc-result' },
        h('div', { className: 'gc-result-meta' }, h('bdi', null, name),
          h('span', { className: 'gc-small' }, timeLabel(item.at))),
        long ? h('details', { className: 'gc-result-text' },
          h('summary', null, item.text.replace(/\s+/gu, ' ').slice(0, 155) + '… · ' + t('full')),
          h('div', null, item.text)) : h('div', { className: 'gc-result-text' }, item.text || t('noText')),
        item.files.length ? h(MessageFiles, { ctx, cwd, files: item.files, sessionId: channel.sessionId, channelId: channel.id,
          onOpen: onOpenFile }) : null,
        h('div', { className: 'gc-task-actions' },
          h('button', { type: 'button', className: 'gc-button', onClick: () => onJump(item.id) }, t('jump')),
          item.taskId ? h('button', { type: 'button', className: 'gc-button', onClick: () => onOpenTask(item.taskId) },
            t('task') + ' · ' + item.taskId.slice(0, 8)) : null,
        ),
      )
    }

    function TaskHistoryModal(props) {
      const { ctx, channel, tree, busy, error, onClose, taskJump } = props
      const treeUi = useTaskTreeState({ tree, taskJump, archived: true })
      useModalBehaviour(treeUi.rootRef, onClose, busy)
      const { results, setResults } = props
      const t = (key, params) => textFor(ctx, 'history.' + key, params)
      const [member, setMember] = React.useState('')
      const [range, setRange] = React.useState('')
      const [status, setStatus] = React.useState('')
      const [requested, setRequested] = React.useState(null)
      const [folded, setFolded] = React.useState(new Set())
      const counter = React.useRef(null)
      const since = historySince(range, Date.now())
      const labels = React.useMemo(() => historyMemberLabels(channel.members, textFor(ctx, 'search.removed')), [ctx, channel.members])
      const history = React.useMemo(() => results ? null : archivedHistory(channel, tree, { member, status, since }),
        [channel, tree, member, status, since, results])
      const deliveries = React.useMemo(() => results ? publicDeliveries(channel, { member, format: status, since }) : null,
        [channel, member, status, since, results])
      const entries = results ? deliveries.entries : history.roots
      const { items, page, pages } = historyPage(entries, requested, !results && taskJump && tree.path(taskJump.id)[0])
      const filter = (setter, value) => { setter(value); setRequested(0); setFolded(new Set()) }
      const clear = () => { setMember(''); setRange(''); setStatus(''); setRequested(null); setFolded(new Set()) }
      const changeView = show => {
        if (show === results) return
        clear(); setResults(show)
        treeUi.rootRef.current.scrollTop = 0
      }
      const nextPage = number => {
        setRequested(number)
        treeUi.rootRef.current.scrollTop = 0
        counter.current?.focus({ preventScroll: true })
      }
      const openTask = id => { clear(); props.onOpenTask(id) }
      const jump = messageId => { props.onJump(messageId); onClose() }
      const toggle = id => setFolded(current => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id); else next.add(id)
        return next
      })
      const detailProps = { ...props, onJump: jump, onOpenTask: openTask, history: { ...history, labels, folded, toggle } }
      const filtering = Boolean(member || status || range)
      const looseAssignments = React.useMemo(() => {
        if (results || filtering) return []
        const linked = new Set(channel.tasks.map(task => task.sourceId))
        return channel.messages.filter(m => m.kind === 'assignment' && !linked.has(m.id))
      }, [channel, results, filtering])
      const select = (label, value, setter, options) => h('label', null, t(label), h('select', {
        className: 'gc-select', value, onChange: event => filter(setter, event.target.value),
      }, options.map(([key, name]) => h('option', { key, value: key, title: name }, name))))
      const choices = (all, values) => [['', t(all)], ...values.map(key => [key, t(key)])]
      const summary = results ? t('summary', { count: entries.length, files: deliveries.files })
        : history.matches ? t('matches', { count: history.matches.size }) : t('total', { count: entries.length })
      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
      }, h('section', {
        className: 'gc-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'gc-history-title', ref: treeUi.rootRef,
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-history-title' }, t(results ? 'resultsTitle' : 'title', { channel: channel.name })),
          h('button', { className: 'gc-button', type: 'button', onClick: onClose }, textFor(ctx, 'search.close')),
        ),
        error ? h('p', { className: 'gc-error' }, error) : null,
        h('div', { className: 'gc-history-tabs', role: 'group', 'aria-labelledby': 'gc-history-title' },
          [false, true].map(show => h('button', { key: String(show), type: 'button', 'aria-pressed': show === results,
            className: 'gc-button' + (show === results ? ' gc-active' : ''), onClick: () => changeView(show) }, t(show ? 'results' : 'tasks')))),
        h('div', { className: 'gc-history-filters' },
          select('owner', member, setMember, [['', t('everyone')], ...labels]),
          select(results ? 'published' : 'activity', range, setRange, choices('allTime', ['today', 'week', 'month'])),
          select(results ? 'format' : 'status', status, setStatus, results ? choices('anyFormat', ['withFiles', 'textOnly']) : choices('anyStatus', ['done', 'delegated', 'cancelled'])),
          h('button', { className: 'gc-button', type: 'button', disabled: !filtering, onClick: clear }, textFor(ctx, 'search.clear')),
        ),
        h('div', { className: 'gc-history-list', 'data-gc-history-root-list': results ? undefined : '' },
          h('div', { className: 'gc-history-count', ref: counter, role: 'status', tabIndex: -1 }, summary,
            pages > 1 && ' · ' + t('page', { number: page + 1, pages })),
          items.map(item => results ? h(PublicDelivery, { key: item.id, ctx, channel, item, labels, cwd: props.cwd,
            onOpenFile: props.onOpenFile, onJump: jump, onOpenTask: openTask })
            : h(TaskTreeRow, { key: item.id, task: item, tree, treeUi, detailProps, archived: true, now: 0 })),
          !entries.length && h('p', { className: 'gc-history-empty' }, t(filtering ? 'noMatch' : results ? 'noResults' : 'empty')),
          pages > 1 && h('div', { className: 'gc-history-pages' },
            h('button', { type: 'button', className: 'gc-button', disabled: !page, onClick: () => nextPage(page - 1) }, t('previous')),
            h('span', null, t('page', { number: page + 1, pages })),
            h('button', { type: 'button', className: 'gc-button', disabled: page + 1 >= pages, onClick: () => nextPage(page + 1) }, t('next')),
          ),
          looseAssignments.length ? h('details', { className: 'gc-history-assignments' },
            h('summary', null, t('old', { count: looseAssignments.length })),
            looseAssignments.map(item => h('div', { key: item.id, className: 'gc-history-row' },
              h('div', { className: 'gc-task-detail' }, item.text),
              h('button', {
                type: 'button', className: 'gc-link gc-small', onClick: () => jump(item.id),
              }, t('jumpOld')),
            )),
          ) : null,
        ),
      )))
    }

    // Completions belong to public root tasks, not individual model turns or
    // private handoffs. The first snapshot is a baseline, never a backlog.
    function projectReminders(rows, statuses, before, dismissed, archived = []) {
      const known = new Map(before), pending = [], done = [], checks = []
      for (const row of rows) {
        const channel = row.channel
        if (!channel || row.offline || row.error || archived.includes(channel.sessionId)) continue
        const key = readCursorKey(row)
        const prior = before.get(key), roots = new Map(), asked = new Set()
        const members = new Map((channel.members ?? []).map(member => [member.id, member]))
        const messages = new Map((channel.messages ?? []).map(m => [m.id, m]))
        for (const task of channel.tasks ?? []) {
          const member = members.get(task.memberId)
          const item = { key, taskId: task.id, workspace: row.workspaceName, channelName: channel.name,
            memberName: member?.name, channelId: channel.id, sessionId: channel.sessionId }
          const token = (kind, id) => JSON.stringify([key, task.id, kind, id])
          if (!task.parentId && !task.discussionId && !task.planningStage) {
            const finished = task.status === 'done'
            const id = token('done', task.resultId ?? null)
            // 0 active, 1 previously completed, 2 completed while observing.
            const state = !finished ? 0 : !prior ? 1 : prior.get(task.id) === 1 ? 1 : 2
            roots.set(task.id, state)
            if (state === 2 && !dismissed.has(id)) done.push({ ...item, kind: 'done', id })
          }
          if (member?.removedAt || member?.sessionDeletedAt || task.manualPause) continue
          if (task.status === 'waiting') {
            const qid = task.pendingQuestionId ?? task.questionId, question = messages.get(qid)
            if (!qid || !question || question.kind && question.kind !== 'question' || question.closedByTransfer || question.closedByDeletion
              || question.taskId && question.taskId !== task.id || task.answeredQuestionId === qid || asked.has(qid)) continue
            asked.add(qid)
            const id = token('reply', qid)
            if (!dismissed.has(id)) pending.push({ ...item, kind: 'reply', id })
          } else if (task.status === 'delivering' && task.noticeId && member?.sessionId) {
            const status = statuses.get(member.sessionId), interaction = status?.pendingInteraction
            if (!status?.running || !interaction?.key || interaction.sessionId !== member.sessionId || archived.includes(member.sessionId)
              || !['approval', 'question', 'plan-review'].includes(interaction.kind)) continue
            const id = token(interaction.kind, [task.noticeId, interaction.key])
            if (!dismissed.has(id)) checks.push({ ...item, kind: interaction.kind, id, noticeId: task.noticeId,
              turn: task.receipts?.find(r => r.noticeId === task.noticeId)?.turn, memberSession: member.sessionId })
          }
        }
        known.set(key, roots)
      }
      return { known, items: pending.concat(done.reverse()), checks }
    }

    // Audit events alone do not mean a human can decide. A real pending
    // interaction must ALSO be associated with this exact, still-open task turn.
    function reminderTurn(state, event, task) {
      if (event.type === 'turn/end') return null
      if (event.type === 'turn/start') return { turn: event.data.turn, owner: false }
      if (event.type === 'step/start' && state?.turn !== event.data.turn) return { turn: event.data.turn, owner: false }
      if (event.type !== 'user/message' || !state) return state
      const source = event.data.source
      if (event.data.id === task.noticeId && source?.kind === 'group-channel-task'
        && source.channelId === task.channelId && source.taskId === task.taskId) return { ...state, owner: true }
      if (!source || source.kind === 'user' && !source.contextKind || source.kind === 'group-channel-task') return { ...state, mixed: true }
      return state
    }

    function belongsToTask(state, task) {
      return Boolean(state && !state.mixed && Number.isInteger(state.turn) && (state.owner || state.turn === task.turn))
    }

    const reminderBaselines = new Map(), hiddenReminders = new Set()

    function ReminderCheck({ ctx, item, onChange }) {
      React.useEffect(() => {
        const controller = new AbortController()
        const watch = async () => {
          let current = null, shown = false
          try {
            for await (const frame of ctx.remote.session.follow({ address: { kind: 'session', sessionId: item.memberSession },
              maxMessages: 16, turnWindow: { minMessages: 1, minTurns: 1 } }, controller.signal)) {
              if (controller.signal.aborted) break
              if (frame.type === 'snapshot') current = frame.records.reduce((s, r) => reminderTurn(s, r.event, item), null)
              if (frame.type === 'event') current = reminderTurn(current, frame.event, item)
              const valid = belongsToTask(current, item)
              if (valid !== shown) onChange(item.id, shown = valid)
            }
          } catch { /* Never guess ownership after disconnect. */ }
          finally { if (shown && !controller.signal.aborted) onChange(item.id, false) }
        }
        void watch()
        return () => { controller.abort(); onChange(item.id, false) }
      }, [ctx, item.id, item.memberSession, item.turn, onChange])
      return null
    }

    function TaskReminders({ ctx, rows, statuses, archived, busy, onOpen, compact = false }) {
      const [expanded, expand] = React.useState(false)
      const [version, changed] = React.useReducer(n => n + 1, 0)
      const [verified, setVerified] = React.useState(() => new Set())
      const onChange = React.useCallback((id, valid) => setVerified(prev => {
        if (prev.has(id) === valid) return prev
        const next = new Set(prev)
        if (valid) next.add(id)
        else next.delete(id)
        return next
      }), [])
      const data = React.useMemo(() => projectReminders(rows, statuses, reminderBaselines, hiddenReminders, archived), [rows, statuses, archived, version])
      React.useLayoutEffect(() => { for (const [k, v] of data.known) reminderBaselines.set(k, v) }, [data])
      const items = data.checks.filter(item => verified.has(item.id)).concat(data.items)
      React.useEffect(() => { if (items.length < 2) expand(false) }, [items.length])
      const t = (key, params) => textFor(ctx, 'reminder.' + key, params)
      const first = items[0]
      const firstLabel = first && [t(first.kind), first.channelName, first.memberName, first.workspace, t(first.memberSession ? 'session' : 'task')].filter(Boolean).join(' · ')
      const dismiss = item => { hiddenReminders.add(item.id); changed() }
      const visit = item => { if (onOpen(item) !== false && item.kind === 'done') dismiss(item) }
      return h(React.Fragment, null,
        data.checks.map(item => h(ReminderCheck, { key: item.id, ctx, item, onChange })),
        compact && first ? h('div', { className: 'gc-reminder-compact', 'data-action': first.kind !== 'done' || undefined },
          h('button', { type: 'button', className: 'gc-link', title: firstLabel, 'aria-label': firstLabel, disabled: busy,
            onClick: () => visit(first) }, t(first.kind), items.length > 1 ? ` (${items.length})` : '', ' · ', first.channelName),
          h('button', { type: 'button', className: 'gc-link', title: t('hide'), 'aria-label': t('hide'), onClick: () => dismiss(first) }, '×'))
        : items.length > 0 && h('div', { className: 'gc-reminders', 'data-action': items[0].kind !== 'done' || undefined },
          items.slice(0, expanded ? items.length : 1).map((item, i) => {
            const text = [item.channelName, item.memberName, item.workspace, item.taskId.slice(0, 8)].filter(Boolean).join(' · ')
            const label = [t(item.kind), text, t(item.memberSession ? 'session' : 'task')].join(' · ')
            return h('div', { key: item.id, className: 'gc-reminder' },
              h('button', { className: 'gc-link', type: 'button', disabled: busy, title: label, 'aria-label': label,
                onClick: () => visit(item) },
                h('b', null, t(item.kind)), h('span', null, text)),
              !i && items.length > 1 && h('button', { className: 'gc-button', type: 'button', 'aria-expanded': expanded,
                onClick: () => expand(!expanded) }, expanded ? t('less') : t('more', { count: items.length - 1 })),
              h('button', { type: 'button', className: 'gc-button', title: t('hide'), 'aria-label': t('hide'), onClick: () => dismiss(item) }, '×'))
          })))
    }

    function queueOrder(a,b) {
      const rank = row => (row.expedite ? 10 : 0) + (row.priority ?? 0)
      return rank(b) - rank(a) || a.at - b.at
    }

    function visitChannelReminder(ctx, rows, item) {
      const target = rows.find(r => r.channel && !r.error && !r.offline && readCursorKey(r) === item.key)
      if (!target) { ctx.contextMenus.notify(textFor(ctx, 'reminder.stale')); return false }
      if (item.memberSession) {
        ctx.uiWorkspace.openSession(item.memberSession)
        return true
      }
      openChannelSession(ctx, target.channel)
      appStore.update({ reminderTarget: { ...item, sequence: appStore.snapshot.openSequence } })
      return true
    }

    function ChannelHeaderReceipts(props) {
      const sessions = props.useSessions(value => value)
      const workspaces = props.useWorkspaces(value => value)
      const channels = useChannels(props.ctx, sessions, workspaces)
      const statuses = props.useSessionStatus(value => value)
      const [open, setOpen] = React.useState(false)
      const [selectedTask, setSelectedTask] = React.useState(null)
      const reminders = !channels.rows.some(row => row.channel?.sessionId === props.sessionId) && h(TaskReminders, {
        compact: true, ctx: props.ctx, rows: channels.rows, statuses, archived: workspaces.archivedSessionIds,
        busy: open, onOpen: item => visitChannelReminder(props.ctx, channels.rows, item),
      })
      const available = channels.rows.flatMap(row => {
        if (!row.channel) return []
        // A directly joined session may leave and rejoin under another member ID.
        // Include each matching membership for history, not for active routing.
        const byMember = new Map(row.channel.members.filter(member => member.sessionId === props.sessionId)
          .map(member => [member.id, member]))
        if (!byMember.size) return []
        return row.channel.tasks.flatMap((task, index) => byMember.has(task.memberId) && taskHasReceipt(task)
          ? [{ row, member: byMember.get(task.memberId), task, index }] : [])
      })
      const priority = ['delivering', 'queued', 'waiting', 'paused']
      const current = channels.rows.flatMap(({ channel, error }) => {
        if (!channel || error) return []
        const member = activeMembers(channel).find(m => m.sessionId === props.sessionId)
        if (!member) return []
        return channel.tasks.filter(t => t.memberId === member.id && priority.includes(t.status)
          && !(t.treeRootId && (['request','submission'].includes(t.kind) || t.kind === 'discussion' && !t.planningStage)))
          .map(task => ({ task, channel }))
      }).sort((a,b) => priority.indexOf(a.task.status) - priority.indexOf(b.task.status)
        || (a.task.status === 'queued' ? queueOrder(a.task, b.task) : b.task.at - a.task.at))[0]
      if (!available.length && !current) return reminders
      // The source jump starts on the newest task: last activity first, then the
      // order the task was created, so records without timestamps keep the order.
      const newest = available.slice().sort((left, right) => {
        const leftAt = taskTime(left.row.channel, left.task)
        const rightAt = taskTime(right.row.channel, right.task)
        if (leftAt !== rightAt) return rightAt - leftAt
        return right.index - left.index
      })
      const selected = newest.find(value => value.task.id === selectedTask?.id) || newest[0]
      const task = current?.task
      const goal = task && taskGoal(current.channel, task)
      const status = task && (stoppedAttempt(task) ? textFor(props.ctx, 'watch.label')
        : task.manualPause ? textFor(props.ctx, 'task.manuallyPaused') : task.waitingForChildren ? textFor(props.ctx, 'current.children')
        : task.status === 'paused' && task.blockedBy?.length ? textFor(props.ctx, 'current.dependency') : statusLabel(task.status))
      return h(React.Fragment, null,
        reminders,
        current ? h('button', { type: 'button', className: 'gc-button gc-current',
          title: textFor(props.ctx, 'current.title', { channel: current.channel.name, goal, status }),
          onClick: () => openChannelSession(props.ctx, current.channel, task.sourceId || task.requestId),
        }, h('span', null, '↩ ' + current.channel.name), h('b', null, status), h('span', null, goal)) : null,
        selected ? h('button', {
          type: 'button',
          className: 'gc-button gc-receipt-action',
          title: '查看来自频道的任务与交办来源',
          onClick: () => { setSelectedTask(selected.task); setOpen(true) },
        }, `频道任务来源 · ${available.length}`) : null,
        open && selected ? h(TaskReceiptDialog, {
        ctx: props.ctx,
        channel: selected.row.channel,
          task: selected.task,
          availableTasks: newest.filter(value => value.row.id === selected.row.id),
          onSelectTask: setSelectedTask,
          onClose: () => setOpen(false),
          onReturn: (channelId, messageId) => {
            appStore.update({ selectedChannelId: channelId, jumpMessageId: messageId })
            props.ctx.layout.selectPanel(PANEL)
            setOpen(false)
          },
        }) : null,
      )
    }

    const CHANNEL_BACKGROUND_TYPES = ['image/jpeg', 'image/png', 'image/webp']

    async function prepareChannelBackground(file) {
      if (!CHANNEL_BACKGROUND_TYPES.includes(file.type)) throw new Error('background.type')
      if (file.size > 10 * 1024 * 1024) throw new Error('background.size')
      try {
        const bitmap = await createImageBitmap(file)
        try {
          const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(bitmap.width * scale))
          canvas.height = Math.max(1, Math.round(bitmap.height * scale))
          canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
          const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .82))
          if (!image) throw new Error('Encoding failed')
          return image
        } finally {
          bitmap.close()
        }
      } catch {
        throw new Error('background.decode')
      }
    }

    async function accessChannelBackground(id, image) {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('dsh-group-channel-backgrounds', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('images')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction('images', image === undefined ? 'readonly' : 'readwrite')
          const store = tx.objectStore('images')
          const request = image === undefined ? store.get(id) : image ? store.put(image, id) : store.delete(id)
          tx.oncomplete = () => resolve(request.result)
          tx.onabort = () => reject(tx.error)
        })
      } finally {
        db.close()
      }
    }

    function useChannelBackground(channelId) {
      const [saved, setSaved] = React.useState(null)
      const [preview, setPreview] = React.useState(null)
      const scope = React.useRef(null)
      React.useEffect(() => {
        setSaved(null)
        if (!channelId) return
        const current = { id: channelId, updated: false }
        scope.current = current
        void accessChannelBackground(channelId).then(image => {
          if (scope.current === current && !current.updated && image instanceof Blob) {
            setSaved({ id: channelId, image })
          }
        }).catch(() => {})
        return () => { scope.current = null }
      }, [channelId])
      const image = saved?.id === channelId ? saved?.image : null
      React.useEffect(() => {
        if (!image) { setPreview(null); return }
        const url = URL.createObjectURL(image)
        setPreview({ image, url })
        return () => URL.revokeObjectURL(url)
      }, [image])
      return {
        url: image && preview?.image === image ? preview.url : null,
        async save(file) {
          const current = scope.current
          if (current?.id !== channelId) return
          const image = file ? await prepareChannelBackground(file) : null
          try {
            await accessChannelBackground(channelId, image)
          } catch {
            throw new Error('background.storage')
          }
          if (scope.current === current) {
            current.updated = true
            setSaved(image ? { id: channelId, image } : null)
          }
        },
      }
    }

    function ChannelBackgroundPicker({ ctx, background }) {
      const input = React.useRef(null)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const select = async file => {
        setSaving(true)
        setError('')
        try {
          await background.save(file)
        } catch (reason) {
          setError(textFor(ctx, reason.message))
        } finally {
          setSaving(false)
        }
      }
      return h('fieldset', { className: 'gc-appearance-background', disabled: saving },
        h('legend', null, textFor(ctx, 'background.label')),
        h('div', { className: 'gc-background-choices' },
          background.url ? h('img', { className: 'gc-background-preview', src: background.url, alt: '' }) : null,
          h('span', { className: 'gc-small' }, textFor(ctx, background.url ? 'background.custom' : 'background.default')),
          h('input', {
            type: 'file', ref: input, hidden: true, accept: CHANNEL_BACKGROUND_TYPES.join(','),
            'aria-label': textFor(ctx, 'background.choose'),
            onChange: event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void select(file)
            },
          }),
          h('button', { type: 'button', className: 'gc-button', onClick: () => input.current?.click() },
            textFor(ctx, 'background.choose')),
          background.url ? h('button', { type: 'button', className: 'gc-button', onClick: () => { void select(null) } },
            textFor(ctx, 'background.reset')) : null,
        ),
        h('p', { className: 'gc-small gc-appearance-note' }, textFor(ctx, 'background.hint')),
        saving ? h('p', { role: 'status', className: 'gc-small' }, textFor(ctx, 'background.saving')) : null,
        error ? h('p', { role: 'alert', className: 'gc-error' }, error) : null,
      )
    }

    function ChannelAppearancePicker({ ctx, appearance, onChange, background, draftEntry }) {
      const group = React.useId()
      const draft = React.useSyncExternalStore(draftEntry.subscribe, draftEntry.getSnapshot, draftEntry.getSnapshot)
      const layouts = [
        { value: 'conversation', title: textFor(ctx, 'appearance.conversation'), description: textFor(ctx, 'appearance.conversationDescription') },
        { value: 'focus', title: textFor(ctx, 'appearance.focus'), description: textFor(ctx, 'appearance.focusDescription') },
      ]
      const palettes = [
        { value: 'blue', title: textFor(ctx, 'appearance.blue') },
        { value: 'sage', title: textFor(ctx, 'appearance.sage') },
        { value: 'graphite', title: textFor(ctx, 'appearance.graphite') },
        { value: 'amber', title: textFor(ctx, 'appearance.amber') },
        { value: 'violet', title: textFor(ctx, 'appearance.violet') },
      ]
      return h('details', { className: 'gc-modal-section' },
        h('summary', { className: 'gc-settings-summary' }, textFor(ctx, 'appearance.label')),
        h('fieldset', { className: 'gc-appearance', 'aria-describedby': group + '-note' },
          h('legend', null, textFor(ctx, 'appearance.layout')),
          h('div', { className: 'gc-appearance-options' }, layouts.map(({ value, title, description }) =>
            h('label', { key: value, className: 'gc-appearance-choice' },
              h('input', {
                type: 'radio', name: group + '-layout', value, checked: appearance.layout === value,
                'aria-labelledby': group + '-' + value,
                'aria-describedby': group + '-' + value + '-description',
                onChange: () => onChange({ layout: value }),
              }),
              h('span', null,
                h('strong', { id: group + '-' + value }, title),
                h('span', { className: 'gc-small', id: group + '-' + value + '-description' }, description),
              ),
            ),
          )),
        ),
        h('fieldset', { className: 'gc-appearance' },
          h('legend', { id: group + '-task-position' }, textFor(ctx, 'taskPosition.label')),
          h('select', {
            className: 'gc-select', value: appearance.taskPosition, 'aria-labelledby': group + '-task-position',
            'aria-describedby': group + '-task-position-hint',
            onChange: event => onChange({ taskPosition: event.target.value }),
          },
          h('option', { value: 'auto' }, textFor(ctx, 'taskPosition.auto')),
          h('option', { value: 'left' }, textFor(ctx, 'taskPosition.left')),
          h('option', { value: 'right' }, textFor(ctx, 'taskPosition.right')),
          h('option', { value: 'top' }, textFor(ctx, 'taskPosition.top')),
          h('option', { value: 'composer' }, textFor(ctx, 'taskPosition.composer'))),
          h('p', { id: group + '-task-position-hint', className: 'gc-small gc-appearance-note' }, textFor(ctx, 'taskPosition.hint')),
        ),
        h('fieldset', { className: 'gc-appearance', 'aria-describedby': group + '-note' },
          h('legend', null, textFor(ctx, 'appearance.colorsAndBackground')),
          h('div', { className: 'gc-palette-options' }, palettes.map(({ value, title }) =>
            h('label', { key: value, className: 'gc-appearance-choice' },
              h('input', {
                type: 'radio', name: group + '-palette', value, checked: appearance.palette === value,
                onChange: () => onChange({ palette: value }),
              }),
              h('span', { className: 'gc-palette-swatch', 'data-palette': value, 'aria-hidden': true }),
              h('span', null, title),
            ),
          )),
          h(ChannelBackgroundPicker, { ctx, background }),
        ),
        h('fieldset', { className: 'gc-appearance' },
          h('legend', null, textFor(ctx, 'composer.settings')),
          h('label', { className: 'gc-appearance-choice' },
            h('input', {
              type: 'checkbox', checked: appearance.composerLocked,
              'aria-labelledby': group + '-composer-lock', 'aria-describedby': group + '-composer-hint',
              onChange: event => onChange({ composerLocked: event.target.checked }),
            }),
            h('span', null,
              h('strong', { id: group + '-composer-lock' }, textFor(ctx, 'composer.lockHeight')),
              h('span', { className: 'gc-small', id: group + '-composer-hint' }, textFor(ctx, 'composer.lockHint')),
            ),
          ),
          h('label', { className: 'gc-appearance-choice', style: { marginTop: 8 } },
            h('input', {
              type: 'checkbox', checked: draft.persist,
              'aria-labelledby': group + '-draft-keep', 'aria-describedby': group + '-draft-privacy',
              onChange: event => draftEntry.setPersist(event.target.checked),
            }),
            h('span', null,
              h('strong', { id: group + '-draft-keep' }, textFor(ctx, 'composer.keep')),
              h('span', { className: 'gc-small', id: group + '-draft-privacy' }, textFor(ctx, 'composer.privacy')),
            ),
          ),
          draft.error ? h('p', { className: 'gc-error gc-small', role: 'alert' }, textFor(ctx, 'composer.' + draft.error)) : null,
          draft.error === 'cleanup' || draft.error === 'changed' ? h('button', {
            className: 'gc-button', type: 'button', onClick: () => draftEntry.setPersist(false),
          }, textFor(ctx, 'composer.retryClear')) : null,
        ),
        h('p', { className: 'gc-small gc-appearance-note', id: group + '-note' }, textFor(ctx, 'appearance.local')),
      )
    }

    function removalBlockFor(channel) {
      return channel.tasks.some(task => !CLOSED_STATUS.includes(task.status))
        ? 'settings.removeBlocked' : channel.memberForks?.length ? 'settings.removeForks' : null
    }

    function requestDisband(ctx, channel, run) {
      const block = removalBlockFor(channel)
      if (block) return ctx.contextMenus.notify(`${channel.name} · ${textFor(ctx, block)}`)
      if (window.confirm(textFor(ctx, 'settings.removeConfirm', { channel: channel.name, workspace: channel.cwd }))) {
        void run({ op: 'remove-channel', name: channel.name, confirm: true })
      }
    }

    // Build a new, bounded report from counts and fixed enums only. Never spread
    // a source record, serialize a caught error or derive a key from user data.
    function diagnosticSnapshot({ channel, sessions, workspace, archivedIds, activities, missing, listFailure, readWarning, archived }, now) {
      const report = {
        // targetDSH is the exact host version this build was verified against,
        // while engines.dsh may accept a wider range.
        format: 'dsh-group-diagnostics/1', plugin: '0.3.7-rc.16', targetDSH: '0.4.0-alpha.1',
        record: channel ? readWarning ? 'cached' : 'available' : listFailure ? 'list' : missing ? 'missing' : 'unreadable',
        workspace: listFailure ? 'unknown' : workspace ? 'mapped' : 'unmapped',
        entry: listFailure ? 'unknown' : archived ? 'archived' : 'active',
      }
      if (!channel) return report
      const rows = value => Array.isArray(value) ? value : []
      const count = (items, predicate) => items.reduce((n, item) => n + Number(Boolean(predicate(item))), 0)
      const members = rows(channel.members).filter(m => m && !m.removedAt)
      const current = new Set(members.map(m => m.id))
      const archivedSessions = new Set(rows(archivedIds))
      const mapped = new Set(rows(workspace?.sessionIds))
      const leader = members.find(m => m.id === channel.leaderId)
      const forks = rows(channel.memberForks)
      report.channel = {
        schema: [1, 2].includes(channel.version) ? channel.version : null,
        rules: [2, 3].includes(channel.rulesVersion) ? channel.rulesVersion : null,
        mode: channel.mode === 'ask' ? 'ask' : channel.mode === 'auto' ? 'auto' : 'unknown',
        setupPending: Boolean(channel.creationPending), titleSyncPending: Boolean(channel.pendingChannelTitle),
        leader: !leader ? 'missing' : leader.ready === false ? 'preparing' : 'ready',
      }
      report.members = {
        active: members.length, removed: count(rows(channel.members), m => m?.removedAt),
        linked: count(members, m => m.linked), forked: count(members, m => m.fork),
        preparing: count(members, m => m.ready === false), archived: count(members, m => archivedSessions.has(m.sessionId)),
        outsideWorkspace: workspace ? count(members, m => !mapped.has(m.sessionId)) : null,
        running: count(members, m => typeof m.sessionId === 'string' && sessions?.byId?.[m.sessionId]?.running === true),
        settingsPending: count(members, m => m.executionOptionsState?.status === 'pending'),
        settingsFailed: count(members, m => m.executionOptionsState?.status === 'error'),
      }
      report.forks = { outstanding: forks.length, failed: count(forks, f => f?.error),
        missingSourceRecord: count(forks, f => f?.missingForkKey), preparing: count(forks, f => f?.cut && !f.error) }
      const tasks = rows(channel.tasks)
      const states = { total: tasks.length, open: 0, queued: 0, delivering: 0, waiting: 0, paused: 0, done: 0, delegated: 0, cancelled: 0, unknown: 0 }
      const signals = { manualPause: 0, awaitingChildren: 0, failedHandoff: 0, missingOwner: 0, interrupted: 0,
        pendingApproval: 0, thinkingOver5min: 0, deliveringWithoutReceipt: 0 }
      for (const task of tasks) {
        const status = task?.status
        if (status === 'completed') states.done++
        else if (ACTIVE_STATUS.includes(status) || CLOSED_STATUS.includes(status)) states[status]++
        else states.unknown++
        if (!task || CLOSED_STATUS.includes(status)) continue
        states.open++
        if (task.manualPause) signals.manualPause++
        if (task.waitingForChildren) signals.awaitingChildren++
        if (task.handoff?.status === 'failed') signals.failedHandoff++
        if (task.memberId && !current.has(task.memberId)) signals.missingOwner++
        if (rows(task.attempts).at(-1)?.status === 'interrupted') signals.interrupted++
        if (status !== 'delivering') continue
        const phase = activities?.get(task.noticeId)
        if (phase?.kind === 'approval') signals.pendingApproval++
        if (phase?.kind === 'thinking' && Number.isFinite(phase.since) && now - phase.since >= THINKING_WARNING_MS) signals.thinkingOver5min++
        if (!task.noticeId || !rows(task.receipts).some(r => r?.noticeId === task.noticeId)) signals.deliveringWithoutReceipt++
      }
      report.tasks = states
      report.openTaskSignals = signals
      report.pending = {
        discussions: count(rows(channel.discussions), d => d?.status === 'running'),
        leaderNotices: count(rows(channel.leaderNotices), n => n?.status === 'queued' || n?.status === 'delivering'),
        memberMessages: rows(channel.pendingMemberMessages).length,
      }
      return report
    }

    function Diagnostics({ ctx, ...source }) {
      const t = (key, params) => textFor(ctx, `diag.${key}`, params)
      const [snapshot, setSnapshot] = React.useState(null)
      const [feedback, setFeedback] = React.useState('')
      const [copying, setCopying] = React.useState(false)
      const preview = React.useRef(null)
      const generation = React.useRef(0)
      const refresh = (open, message = '') => {
        generation.current++
        setFeedback(message)
        setCopying(false)
        if (!open) { setSnapshot(null); return }
        const report = diagnosticSnapshot(source, Date.now())
        setSnapshot({ report, text: JSON.stringify(report, null, 2) })
      }
      const copy = async () => {
        const ticket = generation.current
        setCopying(true)
        try {
          await navigator.clipboard.writeText(snapshot.text)
          if (ticket === generation.current) setFeedback('copied')
        } catch {
          if (ticket === generation.current) {
            preview.current?.focus()
            preview.current?.select()
            setFeedback('manual')
          }
        } finally { if (ticket === generation.current) setCopying(false) }
      }
      const save = () => {
        let url
        try {
          url = URL.createObjectURL(new Blob([snapshot.text], { type: 'application/json;charset=utf-8' }))
          const link = document.createElement('a')
          link.download = 'dsh-group-diagnostics.json'
          link.href = url
          link.click()
          setFeedback('saved')
        } catch { setFeedback('saveFailed') }
        finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 30000) }
      }
      const report = snapshot?.report
      return h('details', { className: 'gc-modal-section gc-diagnostics', onToggle: event => refresh(event.currentTarget.open) },
        h('summary', { className: 'gc-settings-summary' }, t('title'), h('span', { className: 'gc-small' }, t('preview'))),
        snapshot && h(React.Fragment, null,
          h('div', { className: 'gc-diag-note' }, t('note')),
          report.record !== 'available' && h('div', { className: 'gc-error' }, t(report.record)),
          report.tasks && h('strong', null, t('summary', { members: report.members.active, open: report.tasks.open,
            waiting: report.tasks.waiting, paused: report.tasks.paused })),
          h('textarea', { ref: preview, readOnly: true, spellCheck: false, className: 'gc-input gc-diag-text',
            'aria-label': t('title') + ' JSON', value: snapshot.text }),
          h('div', { className: 'gc-modal-actions' },
            h('button', { type: 'button', className: 'gc-button gc-primary', disabled: copying, onClick: copy }, t('copy')),
            h('button', { type: 'button', className: 'gc-button', disabled: copying, onClick: save }, t('save')),
            h('button', { type: 'button', className: 'gc-button', disabled: copying, onClick: () => refresh(true, 'updated') }, t('refresh')),
          ),
          h('div', { role: 'status', className: feedback === 'manual' || feedback === 'saveFailed' ? 'gc-error' : 'gc-diag-feedback' }, feedback && t(feedback)),
        ),
      )
    }

    // A role default is valid, not a blocker. Linked chats retain their own settings.
    function channelSetupHints(channel) {
      const eligible = channel.members.filter(m => !m.removedAt && m.ready !== false)
      const bios = eligible.filter(m => !m.introduction?.trim())
      const modelFailed = m => m.executionOptionsState?.status === 'error' && Boolean(m.executionOptions?.model)
      const models = channel.rulesVersion === 3 ? eligible.filter(m => !m.linked &&
        (modelFailed(m) || !m.model && !m.executionOptions?.model)) : []
      const hints = []
      if (!channel.instructions?.trim()) hints.push({ field: 'rules' })
      if (bios.length) hints.push({ field: 'bio', member: bios[0], remaining: bios.length - 1 })
      if (models.length) {
        const member = models.find(modelFailed) ?? models[0]
        hints.push({ field: 'model', member, remaining: models.length - 1, failed: modelFailed(member) })
      }
      return hints
    }

    function ChannelStart({ ctx, channel, busy, onConfigure }) {
      const hints = channelSetupHints(channel)
      const t = (key, params) => textFor(ctx, `start.${key}`, params)
      if (!channel.leaderId && !channel.creationPending) return h('div', { className: 'gc-start', role: 'status' },
        textFor(ctx, activeMembers(channel).length ? 'source.directOnly' : 'source.missingLead'))
      if (channel.creationPending || channel.members.some(m => !m.removedAt && m.ready === false)) {
        return h('div', { className: 'gc-start', role: 'status' }, t('preparing'))
      }
      return h('section', { className: 'gc-start', 'aria-label': t('title') },
        h('h3', { className: 'gc-title' }, t('title')),
        h('p', { className: 'gc-start-note' }, t(hints.length ? 'note' : 'ready')),
        hints.length ? h('div', { className: 'gc-start-list' }, hints.map(({ field, member, remaining, failed }) =>
          h('button', { key: field, className: 'gc-button', type: 'button', disabled: busy, 'aria-haspopup': 'dialog',
            onClick: () => onConfigure({ field, memberId: member?.id }) },
            h('strong', null, t(failed ? 'modelError' : field)),
            h('span', null, t(failed ? 'retryHint' : field + 'Hint', { name: member?.name }),
              remaining ? ' · ' + t('count', { count: remaining }) : null),
          ))) : null,
      )
    }

    function replacementTarget(channel, member) {
      if (member.sessionDeletedAt) return { id: member.id, sessionId: member.sessionId, name: member.name,
        deleted: true, leader: Boolean(member.wasLeader), assumeLead: Boolean(member.wasLeader && !channel.leaderId) }
      return { id: member.id, sessionId: member.sessionId, name: member.name, leader: member.id === channel.leaderId }
    }

    function MemberVacancies({ ctx, channel, run, busy, open }) {
      const missing = channel.members.filter(m => m.vacant && m.sessionDeletedAt && !m.replacedBy)
      if (!missing.length && channel.leaderId) return null
      const t = (key, params) => textFor(ctx, 'source.' + key, params)
      return h('section', { className: 'gc-vacancies', 'aria-live': 'polite' },
        !channel.leaderId && h('strong', null, t('missingLead')),
        missing.map(m => h('div', { key: m.id }, h('span', null, t('vacancy', { name: m.name })),
          h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: () => open(m) }, t('fill')),
          (!m.wasLeader || channel.leaderId) && h('button', { type: 'button', className: 'gc-button', disabled: busy,
            onClick: () => { if (window.confirm(t('dismissConfirm', { name: m.name }))) void run({ op: 'dismiss-vacancy', memberId: m.id, sessionId: m.sessionId }) },
          }, t('dismiss')))))
    }

    // Keep the wire patch independent of display strings. Missing = unchanged;
    // null = inherit. Provider/model are always sent together.
    function bulkBlock(channel, member, drafts) {
      if (channel.rulesVersion !== 3) return 'legacy'
      if (!member || member.removedAt || !member.ready || channel.creationPending) return 'preparing'
      if (member.linked) return 'linked'
      const state = member.executionOptionsState?.status
      if (state === 'pending' || state === 'error') return state
      const draft = drafts[member.id]
      if (draft && ['provider', 'model', 'reasoningEffort', 'permissionPreset'].some(key => draft[key] !== member[key])) return 'dirty'
      return ''
    }

    function bulkModelKey(row) {
      return row?.provider && row.model ? JSON.stringify([row.provider, row.model]) : ''
    }

    function bulkPlan(channel, selected, patch, models, permissions, drafts) {
      const byId = new Map(channel.members.map(m => [m.id, m]))
      const catalog = new Map(models.map(m => [JSON.stringify([m.provider, m.id]), m]))
      const rows = [], targets = []
      const invalid = reason => ({ reason, efforts: [] })
      if (!selected.length) return invalid('select')
      if (new Set(selected).size !== selected.length) return invalid('unavailable')
      const hasModel = Object.hasOwn(patch, 'model')
      if (hasModel !== Object.hasOwn(patch, 'provider') || hasModel && !(patch.model === null && patch.provider === null) && !catalog.has(bulkModelKey(patch))) return invalid('invalid')
      let efforts
      for (const id of selected) {
        const m = byId.get(id)
        if (bulkBlock(channel, m, drafts)) return invalid('unavailable')
        const baseline = m.inheritedExecutionOptions ?? {}
        const inherited = bulkModelKey(baseline), current = bulkModelKey(m)
        const next = hasModel ? bulkModelKey(patch) : current
        const model = next || inherited
        if ((patch.model === null && !inherited) || (patch.permissionPreset === null && !baseline.permissionPreset)
          || (patch.reasoningEffort === null && !model)) return invalid('noDefault')
        const options = catalog.get(model)?.efforts ?? []
        efforts = efforts === undefined ? options : efforts.filter(a => options.some(b => b.id === a.id))
        const resetEffort = patch.model === null || hasModel && model !== (current || inherited)
        const effort = Object.hasOwn(patch, 'reasoningEffort') ? patch.reasoningEffort : resetEffort ? null : m.reasoningEffort
        const permission = Object.hasOwn(patch, 'permissionPreset') ? patch.permissionPreset : m.permissionPreset
        const source = (value, fallback) => ({ value: value || fallback || '', inherited: !value })
        const changes = []
        const compare = (field, before, after) => {
          if (before.value !== after.value || before.inherited !== after.inherited) changes.push({ field, before, after })
        }
        compare('model', source(current, inherited), source(next, inherited))
        compare('effort', source(m.reasoningEffort, !current || current === inherited ? baseline.reasoningEffort : ''),
          source(effort, model === inherited ? baseline.reasoningEffort : ''))
        compare('permission', source(m.permissionPreset, baseline.permissionPreset), source(permission, baseline.permissionPreset))
        const target = { id, sessionId: m.sessionId, name: m.name, revision: m.executionOptionsState?.savedAt ?? 0 }
        rows.push({ ...target, changes })
        if (changes.length) targets.push(target)
      }
      const permission = permissions.find(option => option.value === patch.permissionPreset)
      const reason = !Object.keys(patch).length ? 'fields'
        : (patch.permissionPreset != null && !permission) || (patch.reasoningEffort != null && !efforts.some(e => e.id === patch.reasoningEffort)) ? 'invalid'
          : !targets.length ? 'same' : ''
      const signature = JSON.stringify([channel.id, channel.sessionId, patch, rows, permission?.name, permission?.description])
      return { rows, targets, efforts, reason, signature }
    }

    function BulkMemberOptions({ ctx, channel, roster, permissions, drafts, busy, error, run, clearError, hidden }) {
      const t = (key, params) => textFor(ctx, 'bulk.' + key, params)
      const [selected, setSelected] = React.useState([])
      const [patch, setPatch] = React.useState({})
      const [review, setReview] = React.useState(null)
      const [ack, setAck] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const [expanded, setExpanded] = React.useState(false)
      const request = React.useRef(null)
      const panel = React.useRef(null)
      const choices = permissionOptions(ctx, permissions)
      const members = activeMembers(channel)
      const available = members.filter(m => !bulkBlock(channel, m, drafts))
      const plan = bulkPlan(channel, selected, patch, roster.models, choices, drafts)
      const stale = review && review.signature !== plan.signature
      const permissionRisk = review?.rows.some(row => row.changes.some(change => change.field === 'permission'))
      const locked = busy || Boolean(review)
      const change = () => { setNotice(null); setAck(false); setReview(null); if (error) clearError() }
      const choose = ids => { change(); setSelected(ids) }
      const field = (label, key, options) => {
        const value = key === 'model' ? patch.model === null ? null : bulkModelKey(patch) || undefined : patch[key]
        const encode = item => key === 'model' && item ? item : JSON.stringify(item)
        const encoded = value === undefined ? '' : encode(value)
        return h('label', { className: 'gc-stack' }, textFor(ctx, 'member.' + label), h('select', {
          className: 'gc-select', disabled: locked || key === 'permissionPreset' && (permissions.loading || Boolean(permissions.error)), value: encoded,
          onChange: e => {
            const raw = e.target.value
            const next = { ...patch }
            delete next[key]
            if (key === 'model') {
              delete next.provider
              delete next.reasoningEffort
              if (raw) [next.provider, next.model] = raw === 'null' ? [null, null] : JSON.parse(raw)
            } else if (raw) next[key] = JSON.parse(raw)
            change(); setPatch(next)
          },
        }, h('option', { value: '' }, t('keep')),
        h('option', { value: 'null' }, t(key === 'reasoningEffort' ? 'resetEffort' : 'reset')),
        value != null && !options.some(o => o.value === value) ? h('option', { value: encoded, disabled: true }, t('invalid')) : null,
        options.map(o => h('option', { key: o.value, value: encode(o.value), title: o.description }, o.label))))
      }
      const display = (field, { value, inherited }) => {
        if (!value) return field === 'effort' ? textFor(ctx, 'member.effortDefault') : t('unknown')
        const label = field === 'model' ? JSON.parse(value).join(' / ')
          : field === 'permission' ? permissionLabel(ctx, permissions, value) : value
        return inherited ? `${t('inherit')} · ${label}` : label
      }
      const preview = () => {
        if (busy || plan.reason) return
        if (request.current?.signature !== plan.signature) request.current = { signature: plan.signature, id: crypto.randomUUID() }
        change(); setReview(plan)
      }
      const submit = async () => {
        if (busy || !review || stale || plan.reason || permissionRisk && !ack || request.current?.signature !== plan.signature) return
        const result = await run({ op: 'batch-options', id: request.current.id, confirm: true, targets: review.targets, patch })
        if (!result) return
        request.current = null
        setNotice({ failed: result === 'batch-sync-error', count: review.targets.length })
        setReview(null); setAck(false); setSelected([]); setPatch({})
      }
      React.useEffect(() => {
        if (review || notice) panel.current?.focus({ preventScroll: false })
      }, [review, notice])
      return h('details', { className: 'gc-modal-section gc-bulk', hidden, onToggle: e => setExpanded(e.currentTarget.open) },
        h('summary', { className: 'gc-settings-summary' }, t('title'), h('span', { className: 'gc-small' }, t('caption'))),
        expanded && (channel.rulesVersion !== 3 ? h('p', { className: 'gc-small' }, t('legacy')) : h(React.Fragment, null,
          !review && h(React.Fragment, null,
            h('p', { className: 'gc-small' }, t('help')),
            h('div', { className: 'gc-row' },
              h('button', { type: 'button', className: 'gc-button', disabled: locked || !available.length, onClick: () => choose(available.map(m => m.id)) }, t('all')),
              h('button', { type: 'button', className: 'gc-button', disabled: locked || !selected.length, onClick: () => choose([]) }, t('clear')),
              h('span', { className: 'gc-small', role: 'status' }, t('count', { count: selected.length, max: available.length }))),
            h('div', { className: 'gc-bulk-list' }, members.map(m => {
              const reason = bulkBlock(channel, m, drafts)
              return h('label', { className: 'gc-bulk-pick', key: m.id },
                h('input', { type: 'checkbox', checked: selected.includes(m.id), disabled: locked || Boolean(reason),
                  onChange: e => choose(e.target.checked ? [...selected, m.id] : selected.filter(id => id !== m.id)) }),
                h('bdi', null, m.name), reason && h('span', { className: 'gc-small' }, t(reason)))
            })),
            h('div', { className: 'gc-bulk-fields' },
              field('model', 'model', roster.models.map(m => ({ value: JSON.stringify([m.provider, m.id]), label: `${m.providerName || m.provider} / ${m.name || m.id}` }))),
              field('effort', 'reasoningEffort', plan.efforts.map(e => ({ value: e.id, label: e.name || e.id }))),
              field('permission', 'permissionPreset', choices)),
            h('div', { className: 'gc-small' }, t('effortHelp')),
            (roster.error || permissions.error) && h('div', { className: 'gc-error' }, roster.error || permissions.error),
          ),
          h('div', { ref: panel, tabIndex: -1 }, notice && h('p', { className: notice.failed ? 'gc-error' : 'gc-small', role: 'status' },
            t(notice.failed ? 'syncError' : 'saved', { count: notice.count })),
          review && h(React.Fragment, null,
            h('h3', { className: 'gc-subtitle' }, t('review', { count: review.rows.length })),
            h('div', { className: 'gc-small' }, t('changed', { count: review.targets.length }), ' · ', textFor(ctx, 'member.applied')),
            h('div', { className: 'gc-bulk-diff', tabIndex: 0 }, review.rows.map(row => h('div', { key: row.id },
              h('strong', null, row.name), row.changes.length ? row.changes.map(({ field, before, after }) => h('div', { key: field },
                textFor(ctx, 'member.' + field), ' · ', h('bdi', null, display(field, before)), ' → ', h('b', null, h('bdi', null, display(field, after))))) : t('noChange')))),
            permissionRisk && h('label', { className: 'gc-bulk-pick gc-bulk-risk' },
              h('input', { type: 'checkbox', disabled: busy || Boolean(stale), checked: ack, onChange: e => setAck(e.target.checked) }), t('warning')),
          )),
          (stale || plan.reason && !notice) && h('div', { className: stale || !['fields', 'select'].includes(plan.reason) ? 'gc-error' : 'gc-small', role: 'status' }, t(stale ? 'stale' : plan.reason)),
          error && h('div', { className: 'gc-error', role: 'alert' }, error),
          h('div', { className: 'gc-modal-actions' },
            review && h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: change }, t('edit')),
            h('button', { type: 'button', className: 'gc-button gc-primary', disabled: busy || Boolean(stale || plan.reason) || Boolean(review && permissionRisk && !ack),
              onClick: review ? submit : preview }, review ? t(error ? 'retry' : 'commit', { count: review.targets.length }) : t('preview'))),
        )),
      )
    }

    function ChannelSettingsDialog(props) {
      const rosterDisplay = React.useContext(RosterDisplay)
      const { ctx, channel, sessions, workspaces, channels, avatarIndexes, busy, error, onClose } = props
      const [replace, setReplace] = React.useState(props.replace ?? null)
      const addOnly = props.addOnly || Boolean(replace)
      const t = (key, params) => textFor(ctx, `source.${key}`, params)
      const roster = usePresetRoster(ctx)
      const permissions = usePermissionPresets(ctx)
      const members = activeMembers(channel)
      const availableLeaders = members.filter(member => member.ready !== false)
      const removalBlock = removalBlockFor(channel)
      const [lastOperation, setLastOperation] = React.useState('')
      const removalRequested = lastOperation === 'remove-channel'
      const addRequested = ['put-member', 'member-link', 'fork-member', 'retry-member-fork'].includes(lastOperation)
      const run = (args, ...rest) => {
        setLastOperation(args.op)
        return props.run(args, ...rest)
      }
      const guide = props.guide
      const [membersVisited, setMembersVisited] = React.useState(Boolean(guide?.memberId))
      const [channelMode, setChannelMode] = React.useState(channel.mode || 'ask')
      const [leaderId, setLeaderId] = React.useState(channel.leaderId || '')
      const [description, setDescription] = React.useState(channel.instructions || '')
      // The full settings view keeps its existing copy picker; standalone add and replace start with a fresh session.
      const [addMode, setAddMode] = React.useState(addOnly ? 'new' : 'copy')
      const direct = addMode === 'direct'
      const fresh = addMode === 'new'
      const [sourceSessionId, setSourceSessionId] = React.useState('')
      const [memberName, setMemberName] = React.useState(replace?.name ?? '')
      const [freshOptions, setFreshOptions] = React.useState(null)
      const defaultRole = roster.presets.find(item => item.id === 'standard') ?? roster.presets[0]
      const newMember = { ...(freshOptions ?? { preset: defaultRole?.id }), name: memberName }
      const request = React.useRef(null)
      const replaceTitle = replace && t((replace.deleted ? replace.assumeLead : replace.leader) ? 'replaceLead' : 'replaceTitle', { name: replace.name })
      const replaceChanged = replace && !channel.members.some(item => item.id === replace.id && item.sessionId === replace.sessionId
        && item.name === replace.name && (replace.deleted ? item.vacant && item.sessionDeletedAt && item.wasLeader === replace.leader
          && Boolean(item.wasLeader && !channel.leaderId) === replace.assumeLead : !item.removedAt && (item.id === channel.leaderId) === replace.leader))
      const replaceNote = replace && t(replace.deleted ? replace.assumeLead ? 'fillLead' : 'fillMember' : replace.leader ? 'replaceLeadHint' : 'replaceBusy')
      const replaceHint = t(replace?.deleted ? 'fillHint' : 'replaceHint')
      const name = memberName.trim()
      const tooLong = name.length > 64 && name !== replace?.name
      const [forkTiming, setForkTiming] = React.useState('idle')
      const [filter, setFilter] = React.useState('')
      const sourceGroupId = React.useId()
      const [renameDrafts, setRenameDrafts] = React.useState({})
      const [optionDrafts, setOptionDrafts] = React.useState({})
      const sectionRef = React.useRef(null)
      const membersRef = React.useRef(null)
      const resetEditor = target => {
        setReplace(target)
        setSourceSessionId('')
        setFilter('')
        setMemberName(target?.name ?? '')
        setFreshOptions(null)
        setAddMode(target || props.addOnly ? 'new' : 'copy')
        setLastOperation('')
        props.clearError()
      }
      const exitReplacement = () => {
        if (props.replace) { onClose(); return }
        resetEditor(null)
        requestAnimationFrame(() => {
          const details = membersRef.current
          if (!details) return
          details.open = true
          details.querySelector('summary')?.focus()
        })
      }
      React.useLayoutEffect(() => {
        if (guide?.memberId && membersRef.current) membersRef.current.open = true
      }, [guide])
      useModalBehaviour(sectionRef, replace ? exitReplacement : onClose, busy)
      React.useEffect(() => {
        if (!guide) return
        sectionRef.current?.querySelector('[data-gc-guide]')?.scrollIntoView({ block: 'center', inline: 'nearest' })
      }, [guide])
      React.useEffect(() => {
        if (!addOnly) return
        const section = sectionRef.current
        section.scrollTop = 0
        const input = section.querySelector('[data-gc-initial-focus]')
        if (document.activeElement === document.body || !section.contains(document.activeElement)) input?.focus({ preventScroll: true })
      }, [replace, addOnly, roster.loading])

      React.useEffect(() => {
        setChannelMode(channel.mode || 'ask')
        setLeaderId(channel.leaderId || '')
        setDescription(channel.instructions || '')
      }, [channel.id, channel.mode, channel.leaderId, channel.instructions])

      const groups = fresh ? [] : sessionSourceGroups(ctx, sessions, workspaces, channels, props.workspaceId, channel.sessionId, direct)
      const sourceQuery = filter.trim().toLocaleLowerCase()
      const filtered = groups.map(group => ({
        ...group,
        options: group.options.filter(option => !sourceQuery || option.title.toLocaleLowerCase().includes(sourceQuery)),
      })).filter(group => group.options.length)
      const allOptions = filtered.flatMap(group => group.options)
      const selectedSource = allOptions.find(option => option.sessionId === sourceSessionId)
      const missingField = (fresh || replace) && !name ? t('nameRequired')
        : fresh && !roster.loading && !roster.error && !newMember.preset && !newMember.model ? t('modelRequired') : ''
      const canAdd = !busy && !replaceChanged && !tooLong && !missingField
        && (fresh ? !roster.loading && !roster.error : Boolean(selectedSource))

      const optionsFor = member => optionDrafts[member.id] ?? {
        provider: member.provider, model: member.model,
        reasoningEffort: member.reasoningEffort, permissionPreset: member.permissionPreset,
      }
      const setMemberOption = (member, patch) => setOptionDrafts(current => ({
        ...current, [member.id]: { ...optionsFor(member), ...patch },
      }))
      // An omitted field keeps the current value; an explicit null restores the
      // inherited default. provider and model travel together.
      const postMemberOptions = async (member, payload) => {
        const ok = await run({ op: 'member-options', memberId: member.id, ...payload })
        if (ok) setOptionDrafts(current => { const next = { ...current }; delete next[member.id]; return next })
        return ok
      }
      const saveMemberOptions = member => {
        const draft = optionsFor(member)
        const payload = {}
        if (draft.provider && draft.model) { payload.provider = draft.provider; payload.model = draft.model }
        if (draft.reasoningEffort) payload.reasoningEffort = draft.reasoningEffort
        if (draft.permissionPreset) payload.permissionPreset = draft.permissionPreset
        return postMemberOptions(member, payload)
      }
      const restoreDefaults = (member, keys) => postMemberOptions(member,
        Object.fromEntries(keys.map(key => [key, null])))

      const saveSettings = async () => {
        const saved = await run({ op: 'settings', mode: channelMode, ...(leaderId ? { leaderId } : {}), instructions: description })
        if (saved && guide?.field === 'rules') ctx.contextMenus.notify(textFor(ctx, 'start.saved'), true)
      }
      const addMember = async () => {
        if (!canAdd) return
        if (fresh || replace) {
          const member = fresh ? { ...newMember, name }
            : { kind: direct ? 'link' : 'fork', sourceSessionId: selectedSource.sessionId, name }
          if (replace) {
            const origin = filtered.find(group => group.options.includes(selectedSource))
            const role = newMember.preset ? presetLabel(ctx, newMember.preset, roster.presets) : `${newMember.provider} / ${newMember.model}`
            const permission = newMember.permissionPreset ? permissionLabel(ctx, permissions, newMember.permissionPreset) : permissionDefaultLabel(ctx, permissions)
            const target = fresh ? [t('new'), role, newMember.reasoningEffort, permission].filter(Boolean).join(' · ')
              : `${t(direct ? 'direct' : 'copy')} · ${origin?.path || origin?.name} · ${selectedSource.title}\n${selectedSource.sessionId}`
            const message = [`${channel.name} · ${channel.cwd}`, `${replaceTitle} → ${name}`, target,
              t(fresh ? 'newHint' : direct ? 'directHint' : 'forkNow'), replaceHint, replaceNote].join('\n\n')
            if (!window.confirm(message)) return
          }
          const signature = JSON.stringify({ member, replace })
          if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() }
          const saved = await run({ op: 'put-member', id: request.current.id, member, replace })
          if (!saved) return
          request.current = null
          const notice = !replace ? 'added' : replace.deleted ? 'filled' : replace.name === name ? 'replaceSame' : 'replaceDone'
          const pending = saved === 'member-sync-pending'
          ctx.contextMenus.notify(t(pending ? 'syncPending' : notice, { old: replace?.name, name }), !pending)
          if (replace) exitReplacement()
          else if (props.addOnly) onClose()
          else setMemberName('')
          return
        }
        const ok = await run(direct
          ? { op: 'member-link', sourceSessionId: selectedSource.sessionId, name: name || undefined }
          : { op: 'fork-member', id: crypto.randomUUID(), sourceSessionId: selectedSource.sessionId, name: name || undefined, timing: forkTiming })
        if (ok) {
          ctx.contextMenus.notify(t(direct ? 'linkedDone' : 'copyQueued', { name: selectedSource.title }), true)
          setSourceSessionId('')
          setMemberName('')
          if (direct && props.addOnly) onClose()
        }
      }
      const renameMember = async member => {
        const name = (renameDrafts[member.id] ?? member.name).trim()
        if (!name || name === member.name) return
        if (await run({ op: 'rename-member', memberId: member.id, name })) {
          setRenameDrafts(current => { const next = { ...current }; delete next[member.id]; return next })
        }
      }

      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget && !busy) onClose() },
      }, h('section', {
        className: 'gc-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'gc-settings-title',
        ref: sectionRef,
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-settings-title' },
            addOnly ? `${replaceTitle || textFor(ctx, 'channel.add')} · ${channel.name}` : textFor(ctx, 'settings.title', { channel: channel.name })),
          h('button', { className: 'gc-button', type: 'button', disabled: busy, onClick: onClose }, '关闭'),
        ),
        h('div', { className: 'gc-small gc-workspace-path' }, channel.cwd),
        !addOnly && h(Diagnostics, {
          ctx, channel, sessions, activities: props.activities, archivedIds: workspaces.archivedSessionIds,
          archived: workspaces.archivedSessionIds.includes(channel.sessionId),
          workspace: workspaces.items.find(item => item.workspaceId === props.workspaceId),
          readWarning: Boolean(channels.rows.find(item => item.channel?.sessionId === channel.sessionId)?.error)
            || !channels.readable?.includes(props.workspaceId),
        }),
        error && !removalRequested && !addRequested && lastOperation !== 'batch-options' ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
        !addOnly && h('section', { className: 'gc-modal-section', 'aria-labelledby': 'gc-channel-rules' },
          h('h3', { className: 'gc-subtitle', id: 'gc-channel-rules' }, '频道规则'),
          h('fieldset', { className: 'gc-settings-mode' },
            h('legend', { className: 'gc-field-label' }, '需求处理'),
            h('div', { className: 'gc-settings-mode-options' }, [
              { value: 'ask', name: '询问我', hint: '适合想自己定细节的请求，有疑问会先问你。' },
              { value: 'auto', name: '自动处理', hint: '适合「许愿」式请求，组长会代为处理疑问。' },
            ].map(({ value, name, hint }) => h(React.Fragment, { key: value },
              h('button', {
                type: 'button', className: 'gc-button' + (channelMode === value ? ' gc-active' : ''),
                disabled: busy, 'aria-pressed': channelMode === value, 'aria-describedby': 'gc-channel-mode-' + value,
                onClick: () => setChannelMode(value),
              }, name),
              h('span', { className: 'gc-small', id: 'gc-channel-mode-' + value }, hint),
            ))),
          ),
          h('label', { className: 'gc-stack' }, '组长',
            h('select', {
              className: 'gc-select', disabled: busy,
              value: availableLeaders.some(member => member.id === leaderId) ? leaderId : '',
              onChange: event => setLeaderId(event.target.value),
            },
              h('option', { value: '', disabled: true }, '选择组长'),
              availableLeaders.map(member => h('option', { key: member.id, value: member.id }, member.name)),
            ),
          ),
          h('label', { className: 'gc-stack', style: { marginTop: 8 } }, '频道说明', h('textarea', {
            className: 'gc-input', rows: 4, maxLength: 8000, value: description, disabled: busy,
            'data-gc-initial-focus': guide?.field === 'rules' ? '' : undefined,
            'data-gc-guide': guide?.field === 'rules' ? '' : undefined,
            placeholder: '说明小组背景、边界、输出格式或协作约定',
            onChange: event => setDescription(event.target.value),
          })),
          h('div', { className: 'gc-modal-actions' },
            h('button', {
              type: 'button', className: 'gc-button gc-remove-channel', disabled: busy || Boolean(removalBlock),
              'aria-describedby': removalBlock ? 'gc-remove-block' : undefined,
              onClick: () => requestDisband(ctx, channel, run),
            }, textFor(ctx, 'settings.removeChannel')),
            h('button', {
              type: 'button', className: 'gc-button gc-primary', disabled: busy,
              onClick: () => { void saveSettings() },
            }, '保存频道设置'),
          ),
          removalBlock ? h('p', { id: 'gc-remove-block', className: 'gc-small' }, textFor(ctx, removalBlock)) : null,
          error && removalRequested ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
        ),
        !addOnly && h(ChannelAppearancePicker, {
          ctx, appearance: props.appearance, onChange: props.onChangeAppearance, background: props.background, draftEntry: props.draftEntry,
        }),
        !props.addOnly && !props.replace && h(BulkMemberOptions, { ctx, channel, roster, permissions, drafts: optionDrafts,
          busy, error: lastOperation === 'batch-options' ? error : '', run, clearError: props.clearError, hidden: addOnly }),
        !addOnly && h('details', {
          ref: membersRef, className: 'gc-modal-section',
          onToggle: event => { if (event.currentTarget.open) setMembersVisited(true) },
        },
          h('summary', { className: 'gc-settings-summary' }, '成员列表',
            h('span', { className: 'gc-small' }, members.length + ' 位在组 · ' + (channel.members.length - members.length) + ' 位已移除'),
          ),
          membersVisited && h('div', { className: 'gc-settings-member-list', role: 'group', 'aria-label': '成员管理', tabIndex: 0 },
            [...rosterDisplay.ordered, ...channel.members.filter(m => m.removedAt)].map(member => {
              if (member.sessionDeletedAt) return h('div', { key: member.id, className: 'gc-member-admin' },
                h('span', null, member.name, ' · ', t('gone')),
                member.vacant && h('button', { type: 'button', className: 'gc-button', disabled: busy,
                  onClick: () => resetEditor(replacementTarget(channel, member)) }, t('fill')))
              const target = guide?.memberId === member.id && !member.removedAt ? guide?.field : null
              const draft = optionsFor(member)
              const draftModel = roster.models.find(row => row.provider === draft.provider && row.id === draft.model)
              const permissionRows = permissionOptions(ctx, permissions)
              const stalePermission = Boolean(draft.permissionPreset)
                && !permissionRows.some(row => row.value === draft.permissionPreset)
              const changed = draft.provider !== member.provider || draft.model !== member.model
                || draft.reasoningEffort !== member.reasoningEffort || draft.permissionPreset !== member.permissionPreset
              const pending = member.executionOptions
              const pendingDiff = pending && (pending.provider !== member.provider || pending.model !== member.model
                || pending.reasoningEffort !== member.reasoningEffort || pending.permissionPreset !== member.permissionPreset)
              return h('div', { key: member.id, className: 'gc-member-admin', role: 'group', 'aria-label': member.name },
                h('div', null,
                  h('div', { className: 'gc-row gc-member-admin-title' },
                    h(MemberAvatar, { memberId: member.id, name: member.name, index: avatarIndexes.get(member.id), usage: member.usage }),
                    h('input', {
                      className: 'gc-input', value: renameDrafts[member.id] ?? member.name, maxLength: 64,
                      disabled: busy || Boolean(member.removedAt),
                      onChange: event => setRenameDrafts(current => ({ ...current, [member.id]: event.target.value })),
                    }),
                    member.id === channel.leaderId && !member.removedAt ? h('span', { className: 'gc-badge' }, '组长') : null,
                  ),
                  h('div', { className: 'gc-small' }, member.removedAt
                    ? '已移出小组；单聊与历史保留，可继续打开查看'
                    : member.linked ? [member.preset && presetLabel(ctx, member.preset, roster.presets), textFor(ctx, 'member.directSettings')].filter(Boolean).join(' · ') : `${member.preset ? presetLabel(ctx, member.preset, roster.presets) : '临时模型'}${member.ready === false ? ' · 准备中' : ''}${member.fork ? ` · 副本自 ${sessions.byId[member.fork.sourceSessionId]?.displayTitle || member.fork.sourceSessionId}` : ''}${` · ${textFor(ctx, 'member.current')} ${member.model || textFor(ctx, 'member.roleModel')}${member.reasoningEffort ? ` · ${member.reasoningEffort}` : ` · ${textFor(ctx, 'member.roleEffort')}`}${member.permissionPreset ? ` · ${permissionLabel(ctx, permissions, member.permissionPreset)}` : ` · ${permissionDefaultLabel(ctx, permissions)}`}`}`),
                  member.executionOptionsState?.status === 'error' && !member.removedAt
                    ? h('div', { className: 'gc-error gc-small', role: 'alert' }, member.executionOptionsState.error || textFor(ctx, 'start.retryHint', { name: member.name }))
                    : pendingDiff ? h('div', { className: 'gc-small', style: { marginTop: 2 } },
                    `${textFor(ctx, 'member.pending')} ${pending.model || textFor(ctx, 'member.roleModel')} · ${pending.reasoningEffort || textFor(ctx, 'member.roleEffort')} · ${pending.permissionPreset ? permissionLabel(ctx, permissions, pending.permissionPreset) : permissionDefaultLabel(ctx, permissions)} · ${textFor(ctx, 'member.applied')}`,
                  ) : null,
                  roster.loading ? h('p', { className: 'gc-small' }, '正在读取模型与角色目录…') : null,
                  roster.error ? h('p', { className: 'gc-error gc-small' }, `目录读取失败：${roster.error}`) : null,
                  permissions.loading ? h('p', { className: 'gc-small' }, '正在读取权限等级目录…') : null,
                  permissions.error ? h('p', { className: 'gc-error gc-small' }, `权限目录读取失败：${permissions.error}`) : null,
                  !member.linked && h('div', { className: 'gc-member-options' },
                    h('select', {
                      className: 'gc-select', value: draft.provider && draft.model ? `${draft.provider}/${draft.model}` : '',
                      'data-gc-initial-focus': target === 'model' ? '' : undefined,
                      'data-gc-guide': target === 'model' ? '' : undefined,
                      'aria-label': `${member.name} · ${textFor(ctx, 'member.model')}`,
                      disabled: busy || Boolean(member.removedAt), title: textFor(ctx, 'member.model'),
                      onChange: event => {
                        const picked = roster.models.find(row => `${row.provider}/${row.id}` === event.target.value)
                        setMemberOption(member, { provider: picked?.provider, model: picked?.id, reasoningEffort: undefined })
                      },
                    }, [h('option', { key: 'none', value: '' }, member.preset ? textFor(ctx, 'member.roleModel') : '不改变模型'), ...roster.models.map(row => h('option', {
                      key: `${row.provider}/${row.id}`, value: `${row.provider}/${row.id}`,
                    }, `${row.providerName || row.provider} / ${row.name || row.id}`))]),
                    h('select', {
                      className: 'gc-select', value: draft.reasoningEffort ?? '',
                      disabled: busy || Boolean(member.removedAt) || !draftModel, title: textFor(ctx, 'member.effort'),
                      onChange: event => setMemberOption(member, { reasoningEffort: event.target.value || undefined }),
                    }, [h('option', { key: 'default', value: '' }, draftModel ? textFor(ctx, 'member.effortDefault') : textFor(ctx, 'member.roleEffort')), ...(draftModel?.efforts ?? []).map(row => h('option', {
                      key: row.id, value: row.id,
                    }, row.name || row.id))]),
                    h('select', {
                      className: 'gc-select', value: draft.permissionPreset ?? '',
                      disabled: busy || Boolean(member.removedAt) || !permissionRows.length, title: textFor(ctx, 'member.permission'),
                      onChange: event => setMemberOption(member, { permissionPreset: event.target.value || undefined }),
                    }, [
                      h('option', { key: 'default', value: '' }, permissionDefaultLabel(ctx, permissions)),
                      ...(stalePermission ? [h('option', {
                        key: 'stale', value: draft.permissionPreset, disabled: true,
                      }, textFor(ctx, 'member.permissionStale', { value: draft.permissionPreset }))] : []),
                      ...permissionRows.map(row => h('option', {
                        key: row.value, value: row.value, title: row.description,
                      }, row.label)),
                    ]),
                    !member.removedAt ? h('div', { className: 'gc-member-option-resets' },
                      h('button', {
                        type: 'button', className: 'gc-button', disabled: busy,
                        title: '恢复继承的模型与推理默认',
                        onClick: () => { void restoreDefaults(member, ['provider', 'model', 'reasoningEffort']) },
                      }, textFor(ctx, 'member.clearModel')),
                      h('button', {
                        type: 'button', className: 'gc-button', disabled: busy,
                        onClick: () => { void restoreDefaults(member, ['permissionPreset']) },
                      }, textFor(ctx, 'member.restorePermission')),
                    ) : null,
                  ),
                ),
                target === 'avatar' && h(RosterEditor, { ctx, member, avatarIndex: avatarIndexes.get(member.id), guided: true }),
                !member.removedAt ? h(MemberIntroductionEditor, { member, busy, run, guided: target === 'bio' }) : null,
                h('div', { className: 'gc-member-toolbar' },
                  !member.removedAt ? h('button', {
                    type: 'button', className: 'gc-button', disabled: busy || renameDrafts[member.id] === undefined,
                    onClick: () => { void renameMember(member) },
                  }, '改名') : null,
                  !member.removedAt && !member.linked ? h('button', {
                    type: 'button', className: 'gc-button', disabled: busy || !changed,
                    title: '写入该成员会话，下一轮开始前生效',
                    onClick: () => { void saveMemberOptions(member) },
                  }, textFor(ctx, 'member.save')) : null,
                  !member.removedAt && h('button', {
                    type: 'button', className: 'gc-button', disabled: busy || member.ready === false,
                    onClick: () => resetEditor(replacementTarget(channel, member)),
                  }, t('replace')),
                  !member.removedAt && channel.rulesVersion !== 3 ? h('span', { className: 'gc-small' }, '旧频道尚未支持保存执行选项') : null,
                  !member.removedAt ? h('button', {
                    type: 'button', className: 'gc-button', disabled: busy || member.id === leaderId,
                    title: member.id === leaderId ? '请先指定另一位组长' : '移除后保留会话历史',
                    onClick: () => { void confirmMemberRemoval(channel, member, run) },
                  }, '移除') : null,
                  h('button', {
                    type: 'button', className: 'gc-button', onClick: () => ctx.uiWorkspace.openSession(member.sessionId),
                  }, '打开单聊'),
                ),
              )
            }),
          ),
        ),
        h('section', { className: 'gc-modal-section', 'aria-label': replaceTitle || textFor(ctx, 'channel.add') },
          !addOnly && h('h3', { className: 'gc-subtitle' }, textFor(ctx, 'channel.add')),
          replace && h('div', { className: 'gc-replace-note' },
            h('strong', null, replaceTitle),
            h('div', { className: 'gc-small' }, sessions.byId[replace.sessionId]?.displayTitle || replace.sessionId),
            h('p', null, replaceHint), h('p', null, replaceNote),
          ),
          h(ChoiceRow, {
            label: textFor(ctx, 'source.mode'), value: addMode, disabled: busy,
            onPick: mode => {
              if (mode === addMode) return
              setSourceSessionId('')
              if (!replace) setMemberName('')
              setAddMode(mode)
              if (addRequested) props.clearError()
            },
            options: [
              { value: 'new', name: t('new') },
              { value: 'copy', name: textFor(ctx, 'source.copy') },
              { value: 'direct', name: textFor(ctx, 'source.direct') },
            ],
          }),
          h('p', { className: 'gc-small' }, t(fresh ? 'newHint' : direct ? 'directHint' : replace ? 'forkNow' : 'copyHint')),
          fresh ? h(React.Fragment, null,
            roster.error || permissions.error ? h('p', { className: 'gc-error', role: 'alert' }, roster.error || permissions.error) : null,
            h(MemberDraft, {
              ctx, newOnly: true, member: newMember, index: members.length, nameLimit: Math.max(64, replace?.name.length ?? 0),
              presets: roster.presets, models: roster.models, permissions, locked: busy || roster.loading,
              onChange: ({ name, ...options }) => { setMemberName(name); setFreshOptions(options) },
            }),
          ) : h(React.Fragment, null,
          direct ? h('p', { className: 'gc-small' }, textFor(ctx, 'source.directLimits')) : null,
          h('input', {
            className: 'gc-input', maxLength: 80, value: filter, disabled: busy,
            'data-gc-initial-focus': addOnly ? '' : undefined,
            placeholder: textFor(ctx, 'source.filter'),
            onChange: event => { setFilter(event.target.value); setSourceSessionId('') },
          }),
          filter ? h('button', {
            type: 'button', className: 'gc-button', style: { width: 'auto', marginTop: 4 },
            onClick: () => setFilter(''),
          }, textFor(ctx, 'source.clear')) : null,
          filtered.length ? h('div', { className: 'gc-pick' }, filtered.map(group => h('section', {
            key: group.key, className: 'gc-pick-group', 'aria-labelledby': sourceGroupId + group.key,
            'aria-describedby': group.path && group.path !== group.name ? sourceGroupId + group.key + '-path' : undefined,
          },
            h('header', { className: 'gc-pick-head' },
              h('h4', { className: 'gc-pick-title', id: sourceGroupId + group.key },
                group.path ? h('span', { className: 'gc-pick-tag' }, textFor(ctx, 'source.workspace')) : null,
                h('span', { className: 'gc-pick-name', title: group.name }, group.name),
              ),
              group.path && group.path !== group.name ? h('div', {
                className: 'gc-pick-path', id: sourceGroupId + group.key + '-path', title: group.path,
              }, group.path) : null,
            ),
            group.options.map(option => h('div', { key: option.sessionId, className: 'gc-pick-row' },
              h('button', {
                type: 'button',
                className: 'gc-link' + (option.sessionId === sourceSessionId ? ' gc-active' : ''),
                disabled: busy,
                'aria-pressed': option.sessionId === sourceSessionId,
                title: `选择「${option.title}」作为来源会话`,
                onClick: () => setSourceSessionId(option.sessionId),
              }, option.title, option.fromChannel ? h('span', { className: 'gc-badge' }, textFor(ctx, 'source.memberOf', { channel: option.fromChannel })) : null),
              h('span', { className: 'gc-small' }, option.running ? textFor(ctx, 'source.running') : agoLabel(option.at)),
            )),
          ))) : h('p', { className: 'gc-small', style: { marginTop: 4 } },
            groups.some(group => group.options.length) ? textFor(ctx, 'source.none')
              : direct ? textFor(ctx, 'source.directEmpty') : '当前没有可添加的普通会话。'),
          h('label', { className: 'gc-stack' }, replace ? t('replaceName') : textFor(ctx, 'draft.aliasLabel'),
            h('input', {
              className: 'gc-input', maxLength: Math.max(64, replace?.name.length ?? 0), value: memberName, disabled: busy,
              placeholder: replace ? replace.name : direct ? textFor(ctx, 'source.directName') : '成员名（可留空以沿用会话标题）',
              onChange: event => setMemberName(event.target.value),
            }),
          ),
          !direct && !replace && h(ChoiceRow, {
            label: '分叉时机（点选）',
            value: forkTiming, disabled: busy,
            onPick: setForkTiming,
            options: [
              { value: 'idle', name: '等来源空闲再分叉', description: '来源会话跑完当前轮并清空队列后建立副本' },
              { value: 'now', name: '立即按当前边界分叉', description: '副本只含已写入日志的历史' },
            ],
          }),
          ),
          missingField ? h('p', { className: 'gc-small', role: 'status' }, missingField) : null,
          replaceChanged || tooLong ? h('p', { className: 'gc-error', role: 'alert' }, t(replaceChanged ? 'replaceChanged' : 'tooLong')) : null,
          error && addRequested ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
          h('div', { className: 'gc-modal-actions' },
            replace && h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: exitReplacement },
              props.replace ? textFor(ctx, 'channel.cancel') : t('back')),
            h('button', {
              type: 'button', className: 'gc-button gc-primary', disabled: !canAdd,
              onClick: () => { void addMember() },
            }, replace ? t('replaceConfirm') : fresh ? t('create') : direct ? t('directAction') : '添加副本'),
          ),
          !replace && (channel.memberForks ?? []).map(fork => h('div', { key: fork.id, className: 'gc-history-row' },
            h('div', null, `${fork.requestedName || sessions.byId[fork.sourceSessionId]?.displayTitle || fork.sourceSessionId} · ${fork.timing === 'idle' ? '等待空闲' : '立即分叉'} · ${fork.error || (fork.cut ? '正在创建副本…' : '等待来源会话')}`),
            h('div', { className: 'gc-row' },
              fork.missingForkKey && !fork.cut ? h('button', {
                type: 'button', className: 'gc-button gc-primary', disabled: busy,
                onClick: () => {
                  if (confirmSessionOnly(fork.requestedName || sessions.byId[fork.sourceSessionId]?.displayTitle || '所选会话')) {
                    void run({ op: 'retry-member-fork', id: fork.id, confirmedMissing: fork.missingForkKey })
                  }
                },
              }, '仅复制会话') : null,
              h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: () => { void run({ op: 'retry-member-fork', id: fork.id }) } }, '重试'),
              h('button', { type: 'button', className: 'gc-button', disabled: busy || Boolean(fork.cut), onClick: () => { void run({ op: 'retry-member-fork', id: fork.id, now: true }) } }, '立即分叉'),
              h('button', { type: 'button', className: 'gc-button', disabled: busy || Boolean(fork.cut), onClick: () => { void run({ op: 'cancel-member-fork', id: fork.id }) } }, '取消'),
            ),
          )),
        ),
      )))
    }

    function writeActivity(event) {
      const call = event.data
      if (event.type !== 'tool/call' || !['write', 'edit', 'apply_patch'].includes(call?.name)) return null
      let args
      try { args = JSON.parse(call.arguments) } catch { return null }
      const path = args?.file_path
      const name = typeof path === 'string' ? path.split(/[\\/]/u).at(-1)?.slice(0, 100) : ''
      return { id: call.callId, file: name?.replace(/[\u0000-\u001f\u007f]/gu, '') }
    }

    const THINKING_WARNING_MS = 5 * 60 * 1000

    function suspectedActivity(phase, now) {
      return phase?.kind === 'thinking' && now - phase.since >= THINKING_WARNING_MS
    }

    function TaskActivityFollow({ ctx, member, noticeId, receiptTurn, reportActivity }) {
      const knownTurn = React.useRef(receiptTurn)
      knownTurn.current = receiptTurn
      React.useEffect(() => {
        if (typeof ctx.remote.session?.follow !== 'function') return
        const controller = new AbortController()
        const tools = new Map()
        const approvals = new Map()
        let turn = null, owned = false, processingSince = null, thinking = null, published = null
        const clearStep = () => {
          tools.clear()
          approvals.clear()
          processingSince = thinking = null
        }
        const observe = event => {
          const { type, data, time } = event
          switch (type) {
            case 'turn/start':
              turn = data.turn
              owned = false
              clearStep()
              break
            case 'turn/end':
              turn = null
              owned = false
              clearStep()
              break
            case 'step/start':
              turn = data.turn
              clearStep()
              thinking = time
              break
            case 'step/end':
              clearStep()
              break
            case 'user/message':
              if (data.id === noticeId && data.source?.kind === 'group-channel-task') owned = true
              break
            case 'assistant/message':
            case 'assistant/attempt':
              if (data.turn === turn) {
                thinking = null
                processingSince = time
              }
              break
            case 'llm/retry-started':
              if (data.turn === turn) thinking = time
              break
            case 'tool/call':
              if (data.turn === turn) {
                const write = writeActivity(event)
                tools.set(data.callId, { kind: write ? 'writing' : 'tool', since: time, file: write?.file, name: data.name })
              }
              break
            case 'tool/result':
              if (tools.delete(data.message?.toolCallId)) processingSince = time
              break
            case 'approval/asked':
              approvals.set(data.id, { kind: 'approval', since: time })
              break
            case 'approval/decided':
              approvals.delete(data.id)
              break
          }
        }
        const watch = async () => {
          try {
            for await (const frame of ctx.remote.session.follow({
              address: { kind: 'session', sessionId: member.sessionId }, maxMessages: 16,
              turnWindow: { minMessages: 1, minTurns: 1 },
            }, controller.signal)) {
              if (controller.signal.aborted) break
              if (frame.type === 'snapshot') frame.records.forEach(row => observe(row.event))
              if (frame.type === 'event') observe(frame.event)
              const inTaskTurn = turn !== null && (owned || knownTurn.current === turn)
              const phase = !inTaskTurn ? null : Array.from(approvals.values()).at(-1)
                ?? Array.from(tools.values()).at(-1)
                ?? (thinking !== null ? { kind: 'thinking', since: thinking } : { kind: 'processing', since: processingSince })
              if (published?.kind === phase?.kind && published?.since === phase?.since
                && published?.name === phase?.name && published?.file === phase?.file) continue
              published = phase
              reportActivity(noticeId, phase)
            }
          } catch {
            // The channel controls still work when the native session stream is unavailable.
          } finally {
            if (!controller.signal.aborted) reportActivity(noticeId, null)
          }
        }
        void watch()
        return () => {
          controller.abort()
          reportActivity(noticeId, null)
        }
      }, [ctx, member.sessionId, noticeId, reportActivity])
      return null
    }

    function MemberActivityStatus({ ctx, phase, now }) {
      const label = phase?.kind === 'writing' && phase.file
        ? textFor(ctx, 'activity.writingFile', { file: phase.file })
        : phase?.kind === 'tool'
          ? textFor(ctx, 'activity.tool', { name: phase.name })
          : textFor(ctx, 'activity.' + (phase?.kind ?? 'claiming'))
      return h(React.Fragment, null,
        h('span', { className: 'gc-live-action', title: label }, label),
        Number.isFinite(phase?.since) ? h('span', { className: 'gc-activity-duration' },
          '· ' + durationLabel(Math.max(0, now - phase.since), ctx)) : null,
      )
    }

    function useMemberLoads(ctx, channel) {
      const [loads, setLoads] = React.useState(undefined)
      React.useEffect(() => {
        let active = true, timer
        const refresh = async () => {
          let data = null
          try {
            const reply = await runCommand(ctx, channel.sessionId, { op: 'member-loads', channelId: channel.id })
            data = JSON.parse(reply.text)
          } catch { /* Do not turn a missing snapshot into zero load. */ }
          if (!active) return
          setLoads(data)
          timer = setTimeout(refresh, 4000)
        }
        void refresh()
        return () => { active = false; clearTimeout(timer) }
      }, [ctx, channel.id, channel.sessionId])
      return loads
    }

    // Display current settings, not a requested change that may not apply until
    // the next turn. An override model does not inherit another model's effort.
    function overviewRows(ordered, tasks, loads) {
      const counts = new Map()
      for (const member of ordered) if (!member.removedAt && !member.sessionDeletedAt) {
        counts.set(member.id, { queued: 0, delivering: 0, waiting: 0, paused: 0 })
      }
      for (const task of tasks) {
        const tally = counts.get(task.memberId)
        if (!tally || !Object.hasOwn(tally, task.status)) continue
        if (task.treeRootId && (task.kind === 'request' || task.kind === 'submission' ||
          task.kind === 'discussion' && !task.planningStage)) continue
        tally[task.status]++
      }
      return ordered.filter(member => counts.has(member.id)).map(member => {
        const baseline = member.inheritedExecutionOptions ?? {}
        const custom = Boolean(member.provider && member.model)
        const same = !custom || member.provider === baseline.provider && member.model === baseline.model
        const load = loads?.[member.id]
        const usage = load ? { pressureTokens: load.usedTokens, contextWindow: load.windowTokens } : member.usage
        const state = member.ready === false ? 'bulk.preparing'
          : load?.state === 'busy' ? 'load.busy' : load?.state === 'idle' ? 'load.idle' : 'load.unknown'
        const status = member.executionOptionsState?.status
        return {
          id: member.id, name: member.name, preset: member.preset, linked: Boolean(member.linked), forked: Boolean(member.fork),
          model: custom ? member.model : baseline.model, provider: custom ? member.provider : baseline.provider,
          roleModel: !custom, effort: member.reasoningEffort || (same ? baseline.reasoningEffort : undefined),
          roleEffort: !member.reasoningEffort && same, permission: member.permissionPreset || baseline.permissionPreset,
          rolePermission: !member.permissionPreset, status: status === 'pending' || status === 'error' ? status : null,
          tasks: counts.get(member.id), state,
          usage: Number.isFinite(usage?.pressureTokens) && usage.pressureTokens >= 0 && Number.isFinite(usage.contextWindow) && usage.contextWindow > 0
            ? { pressureTokens: usage.pressureTokens, contextWindow: usage.contextWindow } : null,
          last: Number.isFinite(load?.lastDeliveryAt) && load.lastDeliveryAt > 0 && load.lastDeliveryAt <= 8640000000000000 ? load.lastDeliveryAt : null,
        }
      })
    }

    function MemberOverview({ ctx, channel, members, avatarIndexes, busy, onClose, onConfigure }) {
      const dialog = React.useRef(null)
      const heading = React.useId()
      const loads = useMemberLoads(ctx, channel)
      const rows = React.useMemo(() => overviewRows(members, channel.tasks, loads), [members, channel.tasks, loads])
      const t = (key, params) => textFor(ctx, 'overview.' + key, params)
      const inherited = (value, fallback, follows) => !value ? textFor(ctx, fallback) : follows ? t('inherited', { value }) : value
      React.useLayoutEffect(() => {
        const node = dialog.current
        node.showModal()
        return () => node.close()
      }, [])
      return h('dialog', { ref: dialog, className: 'gc-modal gc-overview', 'aria-labelledby': heading,
        onCancel: e => { e.preventDefault(); onClose() },
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { id: heading, className: 'gc-title', title: channel.name }, t('heading', { channel: channel.name, count: rows.length })),
          h('button', { type: 'button', className: 'gc-button', onClick: onClose }, textFor(ctx, 'search.close'))),
        h('p', { className: 'gc-overview-note' }, t('hint')),
        !rows.length && h('p', null, t('empty')),
        rows.length > 0 && loads == null && h('p', { className: 'gc-overview-note', role: 'status' }, t(loads === null ? 'unavailable' : 'loading')),
        rows.map(row => h('section', { key: row.id, className: 'gc-overview-person', 'aria-label': row.name },
          h('header', null,
            h(MemberAvatar, { memberId: row.id, name: row.name, index: avatarIndexes.get(row.id), usage: row.usage }),
            h('bdi', null, row.name),
            row.id === channel.leaderId && h('span', { className: 'gc-badge', 'data-tone': 'active' }, textFor(ctx, 'create.lead')),
            h('span', { className: 'gc-badge' }, row.preset ? presetLabel(ctx, row.preset, []) : t('modelRole')),
            (row.linked || row.forked) && h('span', { className: 'gc-badge' }, row.linked ? textFor(ctx, 'bulk.linked') : t('copied')),
            h('span', { className: 'gc-badge', 'data-tone': row.state === 'load.busy' ? 'active' : undefined }, textFor(ctx, row.state)),
            row.status && h('span', { className: 'gc-badge', 'data-tone': 'alert' }, textFor(ctx, 'bulk.' + row.status)),
            h('button', { type: 'button', className: 'gc-button', disabled: busy, 'aria-haspopup': 'dialog',
              'aria-label': `${t('configure')} · ${row.name}`,
              onClick: () => onConfigure({ memberId: row.id, field: row.linked || channel.rulesVersion !== 3 ? 'bio' : 'model' }),
            }, t('configure'))),
          h('dl', null,
            h('dt', null, textFor(ctx, 'member.model')), h('dd', null, inherited(row.model && [row.provider, row.model].filter(Boolean).join(' / '), row.linked ? 'load.unknown' : 'member.roleModel', row.roleModel)),
            h('dt', null, textFor(ctx, 'member.effort')), h('dd', null, inherited(row.effort, row.roleEffort ? 'member.roleEffort' : 'member.effortDefault', row.roleEffort)),
            h('dt', null, textFor(ctx, 'member.permission')), h('dd', null, inherited(row.permission && permissionDisplayName(ctx, row.permission, row.permission), row.linked ? 'load.unknown' : 'member.permissionDefault', row.rolePermission))),
          h('div', { className: 'gc-overview-load' },
            h('div', { className: 'gc-overview-tasks' }, Object.entries(row.tasks).map(([key, value]) =>
              h('span', { key, 'data-tone': !value ? undefined : key === 'waiting' || key === 'paused' ? 'alert' : 'active' }, t(key), ' ', value))),
            h('div', null, gcUsageText(ctx, row.usage)),
            h('div', { className: 'gc-overview-note' }, textFor(ctx, 'load.last', { time: row.last ? new Date(row.last).toLocaleString() : textFor(ctx, 'load.unknown') }))),
        )),
      )
    }

    function LoadPanel({ ctx, channel, members, renderMember }) {
      const loads = useMemberLoads(ctx, channel) ?? {}
      const unknown = textFor(ctx, 'load.unknown')
      return h('div', { className: 'gc-activity-list' },
        h('strong', { className: 'gc-small' }, textFor(ctx, 'load.name')),
        members.map(member => {
          const load = loads[member.id]
          return h(React.Fragment, { key: member.id }, renderMember(member),
            h('div', { className: 'gc-load gc-small' },
              h('span', null, textFor(ctx, 'load.tasks', { state: textFor(ctx, 'load.' + (load?.state ?? 'unknown')),
                running: load?.executing ?? unknown, queued: load?.queued ?? unknown,
                left: load?.remainingTokens == null ? unknown : load.remainingTokens.toLocaleString() + ' tokens' })),
              h('span', null, textFor(ctx, 'load.last', { time: load?.lastDeliveryAt ? new Date(load.lastDeliveryAt).toLocaleString() : unknown }))))
        }))
    }

    function ChannelActivity({ ctx, channel, activities, members, avatarIndexes, busy, error, run, collapsed, onToggle, onReplace }) {
      const { trigger, popover, id, open } = useAnchoredPopover('below')
      const tasks = channel.tasks ?? []
      const activity = new Map()
      for (const discussion of channel.discussions ?? []) {
        if (discussion.status !== 'running') continue
        for (const person of discussion.participants) {
          const partners = discussion.participants.filter(peer => peer.id !== person.id).map(peer => peer.name)
          activity.set(person.id, {
            label: partners.length ? textFor(ctx, 'activity.discussing', { members: partners.join(', ') })
              : textFor(ctx, 'activity.discussion'),
            title: discussion.topic,
          })
        }
      }
      for (const task of tasks) {
        if (task.kind !== 'discussion' || task.planningStage || !ACTIVE_STATUS.includes(task.status)
          || !tasks.some(child => child.parentId === task.id && child.status === 'delivering')) continue
        for (const id of task.participantIds ?? []) {
          if (!activity.has(id)) activity.set(id, { label: textFor(ctx, 'activity.planning'), title: task.goal })
        }
      }
      const now = useNow(activities.size > 0)
      for (const task of tasks) {
        const noticeId = task.status === 'delivering' ? task.noticeId
          : task.status === 'paused' ? task.manualPause?.noticeId : null
        if (!noticeId && task.status !== 'delivering') continue
        const phase = activities.get(noticeId)
        if (task.status === 'paused' && !phase) continue
        const detail = activity.get(task.memberId) ?? {}
        if (!detail.task || suspectedActivity(phase, now)) activity.set(task.memberId, { ...detail, task, phase })
      }
      const count = members.filter(member => activity.has(member.id)).length
      const suspected = members.some(member => suspectedActivity(activity.get(member.id)?.phase, now))
      const label = textFor(ctx, 'activity.name')
      const summary = count ? textFor(ctx, 'activity.count', { count }) : textFor(ctx, 'activity.empty')
      const feedId = id + '-feed'
      const toggleLabel = collapsed ? textFor(ctx, 'activity.expand') : textFor(ctx, 'activity.collapse')
      const renderMember = (member, compact = false) => {
        const detail = activity.get(member.id)
        const status = detail?.task
          ? h(MemberActivityStatus, { ctx, phase: detail.phase, now })
          : detail?.label ?? (compact ? textFor(ctx, 'activity.idle') : null)
        return h(MemberMenu, {
          key: member.id, ctx, channel, member, avatarIndex: avatarIndexes.get(member.id), busy, error, run,
          activity: { status, title: detail?.title ?? detail?.label, compact, suspected: suspectedActivity(detail?.phase, now) },
          onReplace, onOpenSession: compact ? undefined : () => popover.current?.hidePopover(),
        })
      }
      return h(React.Fragment, null,
        // 常驻条:控制簇(展开/收起 + 成员动态)水平居中,位置不随模式与成员数变化;
        // 两行平铺成员区在其下,仅该区域横向滚动,控制按钮不会被卷走。
        // rc.7:整组左对齐,DOM 顺序即视觉顺序:成员卡 → 展开/收起 → 成员动态
        h('div', { className: 'gc-activity-strip' },
          h('section', {
            id: feedId, className: 'gc-activity-feed', hidden: collapsed, 'aria-label': textFor(ctx, 'activity.live'),
          },
            // 只要有在组成员就不渲染「暂无动态」占位;零成员频道才提示。
            !collapsed && !members.length ? h('span', { className: 'gc-small' }, textFor(ctx, 'activity.idleShort')) : null,
            !collapsed ? members.map(member => renderMember(member, true)) : null,
          ),
          h('div', { className: 'gc-activity-controls' },
            h('button', {
              type: 'button', className: 'gc-button gc-activity-toggle',
              title: toggleLabel, 'aria-label': toggleLabel, 'aria-controls': feedId, 'aria-expanded': !collapsed, onClick: onToggle,
            }, h('span', { className: 'gc-roster-chevron', 'aria-hidden': true })),
            h('button', {
              ref: trigger, type: 'button', className: 'gc-button gc-activity-trigger', popoverTarget: id,
              'aria-label': label, 'aria-description': summary, 'aria-controls': id, 'aria-expanded': open,
              'data-active': count > 0, title: label + ' · ' + summary,
            },
              h('span', { className: 'gc-activity-icon', 'aria-hidden': true }),
              h('span', { className: 'gc-activity-label' }, label),
              count ? h('span', { className: 'gc-badge', 'aria-hidden': true }, count > 99 ? '99+' : count) : null,
              suspected ? h('span', { className: 'gc-badge gc-suspect', 'data-gc-suspect': 'member-list' },
                textFor(ctx, 'activity.suspected')) : null,
            ),
          ),
        ),
        h('section', { id, ref: popover, className: 'gc-activity-panel', role: 'region', popover: 'auto', 'aria-label': label },
          open ? h(React.Fragment, null,
            h('div', { className: 'gc-activity-heading' },
              h('strong', null, label),
              h('button', {
                type: 'button', className: 'gc-button', 'aria-label': textFor(ctx, 'activity.close'),
                title: textFor(ctx, 'activity.close'), onClick: () => popover.current.hidePopover(),
              }, '×'),
            ),
            h(LoadPanel, { key: channel.id, ctx, channel, members, renderMember }),
          ) : null,
        ),
      )
    }

    function confirmMemberRemoval(channel, member, run) {
      if (member.id === channel.leaderId) return
      const activeTasks = channel.tasks.filter(row => row.memberId === member.id && ACTIVE_STATUS.includes(row.status))
      const activeDiscussions = (channel.discussions ?? []).filter(discussion => discussion.status === 'running'
        && (discussion.participants ?? []).some(person => person.id === member.id))
      const impact = []
      if (activeTasks.length) impact.push(activeTasks.length + ' 项进行中任务')
      if (activeDiscussions.length) impact.push(activeDiscussions.length + ' 个进行中讨论')
      const detail = impact.length
        ? '该成员当前有' + impact.join('、') + '，移除时会一并取消；单聊和历史仍保留。'
        : '该成员会停止接收新任务，单聊和历史仍保留。'
      if (window.confirm('移除「' + member.name + '」？' + detail)) return run({ op: 'remove-member', memberId: member.id })
    }

    function MemberIntroductionEditor({ member, busy, run, guided = false }) {
      const inputId = React.useId()
      const [draft, setDraft] = React.useState(null)
      const [saved, setSaved] = React.useState(null)
      const stored = member.introduction ?? ''
      const value = draft ?? stored
      const introduction = value.trim()
      const justSaved = saved === introduction

      React.useEffect(() => {
        if (saved !== null && stored === saved) {
          setDraft(current => current?.trim() === saved ? null : current)
        }
      }, [saved, stored])

      const save = async () => {
        if (await run({ op: 'member-introduction', memberId: member.id, introduction })) setSaved(introduction)
      }

      return h('div', { className: 'gc-member-intro' },
        h('div', { className: 'gc-stack' },
          h('label', { htmlFor: inputId }, '个人介绍'),
          h('textarea', {
            id: inputId, className: 'gc-input', rows: 2, maxLength: 500, value, disabled: busy,
            'data-gc-initial-focus': guided ? '' : undefined, 'data-gc-guide': guided ? '' : undefined,
            placeholder: '擅长的工作、熟悉的领域，供派工时参考',
            onChange: event => { setSaved(null); setDraft(event.target.value) },
          })),
        h('div', { className: 'gc-member-intro-actions' },
          justSaved ? h('span', { className: 'gc-small', role: 'status' }, '介绍已保存') : null,
          h('button', {
            className: 'gc-button', type: 'button', disabled: busy || justSaved || introduction === stored,
            onClick: () => { void save() },
          }, '保存介绍')),
      )
    }

    function PrivateNote({ ctx, channel, member }) {
      const [draft, setDraft] = React.useState('')
      const [status, setStatus] = React.useState('')
      const pending = React.useRef(false), mounted = React.useRef(false)
      React.useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
      const label = key => textFor(ctx, 'dm.' + key, { member: member.name })
      const send = async () => {
        if (pending.current || !draft.trim()) return
        pending.current = true
        setStatus('pending')
        let submitted = false
        try {
          // Never use the foreground session, channel composer, shared drafts or
          // command text for the message. Hold the exact generation until ack.
          await ctx.sessions.using(member.sessionId, { source: 'controllerOperation' }, async ref => {
            const { session } = await ref.ready
            const checked = await runCommand(ctx, channel.sessionId, { op: 'check-member', channelId: channel.id,
              memberId: member.id, sessionId: member.sessionId, name: member.name })
            if (!mounted.current || session.sessionId !== member.sessionId || checked.text !== member.sessionId
              || session.getSnapshot().removed) throw new Error()
            const mode = session.getSnapshot().running ? 'steer' : 'queue'
            submitted = true
            const result = await session.prompt([{ type: 'text', text: draft.trim() }], mode, AbortSignal.timeout(20000), crypto.randomUUID())
            if (!result.ok || !result.value?.accepted) throw new Error()
            setDraft('')
            setStatus(mode)
          })
        } catch { setStatus(submitted ? 'fail' : 'changed') }
        finally { pending.current = false }
      }
      return h('details', { className: 'gc-private' }, h('summary', null, label('title')),
        h('span', { className: 'gc-small' }, label('hint')),
        h('textarea', { rows: 3, className: 'gc-input', 'aria-label': label('title'), value: draft, disabled: status === 'pending',
          onChange: e => { setDraft(e.target.value); setStatus('') } }),
        h('button', { type: 'button', className: 'gc-button gc-primary', disabled: !draft.trim() || status === 'pending', onClick: send }, label('send')),
        status ? h('span', { role: 'status', className: 'gc-small' }, label(status)) : null)
    }

    // Local presentation only. Never reorder the authoritative channel or use a
    // display name/session as a member key: both can be reused after replacement.
    const avatarHues = [22, 52, 92, 147, 190, 247, 288, 336]
    const glyphSegments = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    function firstGlyph(text) {
      return glyphSegments.segment(text.trim())[Symbol.iterator]().next().value?.segment ?? ''
    }

    function rosterStorageKey(workspace, channelId, sessionId) {
      return 'dsh.group-channel.roster.v1:' + JSON.stringify([workspace, channelId, sessionId])
    }

    function avatarPreference(value) {
      const glyph = typeof value?.glyph === 'string' ? value.glyph.trim() : ''
      const image = typeof value?.image === 'string' && value.image.length <= 65536 &&
        /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/u.test(value.image) ? value.image : ''
      return {
        glyph: glyph.length <= 32 && !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(glyph) && /[\p{L}\p{N}\p{S}\p{P}]/u.test(glyph)
          && firstGlyph(glyph) === glyph ? glyph : '',
        hue: avatarHues.includes(value?.hue) ? value.hue : null, image,
      }
    }

    function displayRoster(members, order) {
      const byId = new Map(members.map(m => [m.id, m]))
      const result = []
      for (const id of order) if (byId.has(id)) {
        result.push(byId.get(id))
        byId.delete(id)
      }
      return [...result, ...byId.values()]
    }

    function movedRosterIds(members, id, targetId) {
      const ids = members.map(m => m.id)
      const from = ids.indexOf(id), to = ids.indexOf(targetId)
      if (from < 0 || to < 0 || from === to) return null
      ids.splice(from, 1)
      ids.splice(to, 0, id)
      return ids
    }

    function createRosterPreferences(storage) {
      const cache = new Map()
      const get = key => {
        if (cache.has(key)) return cache.get(key)
        const listeners = new Set()
        let raw, volatile = false
        try { raw = JSON.parse(storage().getItem(key)) } catch { /* restricted or malformed storage */ }
        const avatars = new Map()
        if (Array.isArray(raw?.avatars)) for (const pair of raw.avatars) {
          if (Array.isArray(pair) && typeof pair[0] === 'string') avatars.set(pair[0], avatarPreference(pair[1]))
        }
        let state = { order: Array.isArray(raw?.order) ? raw.order.filter(id => typeof id === 'string') : [], avatars }
        const save = next => {
          if (cache.get(key) !== entry) return false
          state = next
          try {
            if (!state.order.length && !state.avatars.size) storage().removeItem(key)
            else storage().setItem(key, JSON.stringify({ order: state.order, avatars: [...state.avatars] }))
            volatile = false
          } catch { volatile = true }
          for (const fn of listeners) fn()
          return !volatile
        }
        const entry = {
          subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
          getSnapshot: () => state,
          sort: order => save({ ...state, order }),
          customize(id, value) {
            const avatars = new Map(state.avatars), clean = avatarPreference(value)
            if (!clean.glyph && clean.hue === null && !clean.image) avatars.delete(id)
            else avatars.set(id, clean)
            return save({ ...state, avatars })
          },
        }
        if (key) cache.set(key, entry)
        return entry
      }
      return { get, drop(key) {
        cache.delete(key)
        try { storage().removeItem(key); return true } catch { return false }
      } }
    }

    const rosterPreferences = createRosterPreferences(() => window.localStorage)
    const RosterDisplay = React.createContext(null)
    function useRosterDisplay(ctx, workspaceId, channel, members) {
      const key = channel ? rosterStorageKey(workspaceId, channel.id, channel.sessionId) : null
      const store = React.useMemo(() => rosterPreferences.get(key), [key])
      const prefs = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
      const ordered = React.useMemo(() => displayRoster(members, prefs.order), [members, prefs.order])
      const drag = React.useRef(null)
      const [dropTarget, setDropTarget] = React.useState(null)
      const move = (id, targetId) => {
        const order = movedRosterIds(ordered, id, targetId)
        if (!order) return
        const name = ordered.find(m => m.id === id).name
        const stored = store.sort(order)
        ctx.contextMenus.notify(textFor(ctx, stored ? 'roster.moved' : 'roster.volatile', { name, position: order.indexOf(id) + 1 }), stored)
      }
      const shift = (id, step) => {
        const index = ordered.findIndex(m => m.id === id)
        if (index >= 0) move(id, ordered[index + step]?.id)
      }
      const end = () => { drag.current = null; setDropTarget(null) }
      const bindings = (member, index) => ordered.length < 2 ? {} : {
        draggable: true,
        'aria-keyshortcuts': 'Alt+ArrowUp Alt+ArrowDown',
        'aria-description': textFor(ctx, 'roster.drag'),
        'data-moving': drag.current?.key === key && drag.current.id === member.id || undefined,
        'data-drop': dropTarget?.key === key && dropTarget.id === member.id ? dropTarget.side : undefined,
        onDragStart(e) {
          e.stopPropagation()
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('application/x-dsh-group-member', 'local')
          drag.current = { key, id: member.id }
          setDropTarget({ key, id: null })
        },
        onDragOver(e) {
          if (drag.current?.key !== key) return
          e.preventDefault(); e.stopPropagation()
          e.dataTransfer.dropEffect = 'move'
          const from = ordered.findIndex(m => m.id === drag.current.id)
          const side = from < 0 || from === index ? undefined : from < index ? 'after' : 'before'
          if (dropTarget?.id !== member.id || dropTarget.side !== side) setDropTarget({ key, id: member.id, side })
        },
        onDrop(e) {
          if (drag.current?.key !== key || e.dataTransfer.getData('application/x-dsh-group-member') !== 'local') return
          e.preventDefault(); e.stopPropagation()
          move(drag.current.id, member.id)
          end()
        },
        onDragEnd: end,
        onKeyDown(e) {
          if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault(); e.stopPropagation()
          shift(member.id, e.key === 'ArrowUp' ? -1 : 1)
          const trigger = e.currentTarget
          requestAnimationFrame(() => { if (trigger.isConnected) { trigger.focus({ preventScroll: true }); trigger.scrollIntoView({ block: 'nearest', inline: 'nearest' }) } })
        },
      }
      return { ordered, bindings, avatars: prefs.avatars, shift, store }
    }

    async function prepareMemberPhoto(file) {
      if (!CHANNEL_BACKGROUND_TYPES.includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error('Invalid avatar')
      const bitmap = await createImageBitmap(file)
      try {
        const side = Math.min(bitmap.width, bitmap.height)
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 96
        canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 96, 96)
        const image = avatarPreference({ image: canvas.toDataURL('image/webp', .84) }).image
        if (!image) throw new Error('Invalid thumbnail')
        return image
      } finally { bitmap.close() }
    }

    function RosterEditor({ ctx, member, avatarIndex, close, guided = false }) {
      const { ordered, avatars, store, shift } = React.useContext(RosterDisplay)
      const position = ordered.findIndex(m => m.id === member.id)
      const t = (key, params) => textFor(ctx, 'roster.' + key, params)
      const picker = React.useRef(null)
      const saved = avatars.get(member.id) ?? avatarPreference(null)
      const [draft, setDraft] = React.useState(saved)
      const [reading, setReading] = React.useState(false)
      const [feedback, setFeedback] = React.useState('')
      const edit = patch => { setDraft(current => ({ ...current, ...patch })); setFeedback('') }
      const preview = avatarPreference(draft)
      const invalid = !draft.image && Boolean(draft.glyph.trim()) && !preview.glyph
      const dirty = invalid || saved.hue !== preview.hue || saved.image !== preview.image || saved.glyph !== preview.glyph
      const colors = t('colors').split('、')
      const save = value => {
        setDraft(value)
        setFeedback(store.customize(member.id, value) ? 'saved' : 'volatile')
      }
      const pick = async event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        setReading(true)
        try { edit({ image: await prepareMemberPhoto(file) }) }
        catch { setFeedback('photoError') }
        finally { setReading(false) }
      }
      return h('details', { className: 'gc-roster-edit', open: guided || undefined },
        h('summary', { 'data-gc-initial-focus': guided ? '' : undefined, 'data-gc-guide': guided ? '' : undefined }, t('edit')),
        h('span', { className: 'gc-small' }, t('local')),
        ordered.length > 1 ? h('div', { className: 'gc-row' },
          h('button', { className: 'gc-button', type: 'button', disabled: reading || dirty || position <= 0,
            onClick: () => { close?.(); shift(member.id, -1) } }, '↑ ' + t('up')),
          h('button', { className: 'gc-button', type: 'button', disabled: reading || dirty || position < 0 || position === ordered.length - 1,
            onClick: () => { close?.(); shift(member.id, 1) } }, '↓ ' + t('down')),
          h('span', { className: 'gc-small' }, t('position', { position: position + 1, count: ordered.length })),
          dirty && h('span', { className: 'gc-small' }, t('pending')),
        ) : null,
        h('div', { className: 'gc-row' },
          h(MemberAvatar, { name: member.name, index: avatarIndex, custom: preview, usage: member.usage }),
          draft.image ? h('button', { className: 'gc-button', type: 'button', disabled: reading, onClick: () => edit({ image: '' }) }, t('clearPhoto'))
            : h('input', { className: 'gc-input', value: draft.glyph, maxLength: 32, 'aria-label': t('glyph'), placeholder: t('glyph'),
              onChange: e => edit({ glyph: e.target.value }) }),
          h('input', { hidden: true, type: 'file', accept: CHANNEL_BACKGROUND_TYPES.join(','), ref: picker, onChange: pick }),
          h('button', { className: 'gc-button', type: 'button', disabled: reading, onClick: () => picker.current?.click() }, t('photo')),
        ),
        h('span', { className: 'gc-small' }, t('photoHint')),
        h('div', { className: 'gc-swatches', role: 'group', 'aria-label': t('color') }, [null, ...avatarHues].map((hue, i) => {
          const label = i === 0 ? t('auto') : colors[i - 1]
          return h('button', { key: i, type: 'button', className: 'gc-button gc-swatch', 'aria-label': label, title: label,
            'aria-pressed': hue === draft.hue, onClick: () => edit({ hue }) },
            hue === null ? '↺' : h('span', { style: { '--gc-chip-hue': hue + 'deg' } }))
        })),
        h('div', { className: 'gc-row' },
          h('button', { type: 'button', className: 'gc-button gc-primary', disabled: invalid || reading, onClick: () => save(preview) }, t('apply')),
          h('button', { type: 'button', className: 'gc-button', disabled: reading, onClick: () => save(avatarPreference(null)) }, t('reset')),
        ),
        invalid || feedback ? h('div', { role: 'status', className: !invalid && feedback === 'saved' ? 'gc-small' : 'gc-error gc-small' }, t(invalid ? 'invalid' : feedback)) : null,
      )
    }

    function MemberMenuFields({ ctx, channel, member, avatarIndex, busy, error, run, close, onOpenSession, onReplace }) {
      const roster = usePresetRoster(ctx)
      const permissions = usePermissionPresets(ctx)
      const pending = member.executionOptions ?? {}
      const inherited = member.inheritedExecutionOptions ?? {}
      const selection = key => Object.hasOwn(pending, key) ? pending[key] ?? '' : member[key] ?? ''
      const modelValue = (provider, model) => provider && model ? JSON.stringify([provider, model]) : ''
      const modelKey = modelValue(selection('provider'), selection('model'))
      const inheritedKey = modelValue(inherited.provider, inherited.model)
      const model = roster.models.find(item => modelValue(item.provider, item.id) === (modelKey || inheritedKey))
      const inheritedModel = roster.models.find(item => modelValue(item.provider, item.id) === inheritedKey)
      const effort = pending.reasoningEffortMode === 'model-default' ? '' : selection('reasoningEffort')
      const permission = selection('permissionPreset')
      const permissionRows = permissionOptions(ctx, permissions)
      const optionsDisabled = busy || member.ready === false || channel.rulesVersion !== 3
      const saveOption = patch => { void run({ op: 'member-options', memberId: member.id, ...patch }) }

      return h(React.Fragment, null,
        h('div', { className: 'gc-member-menu-heading' },
          h(MemberAvatar, { memberId: member.id, name: member.name, index: avatarIndex, usage: member.usage }),
          h('strong', { title: member.name }, member.name),
          member.id === channel.leaderId ? h('span', { className: 'gc-badge' }, '组长') : null,
          h('button', {
            className: 'gc-button gc-member-menu-close', type: 'button', onClick: close,
            'aria-label': '关闭成员菜单', title: '关闭成员菜单',
          }, '×'),
        ),
        h('div', { className: 'gc-member-menu-body' },
          h(RosterEditor, { key: member.id, ctx, member, avatarIndex, close }),
          member.ready && !member.removedAt ? h(PrivateNote, { key: JSON.stringify([channel.id, member.id, member.sessionId, member.name]), ctx, channel, member }) : null,
          error ? h('p', { className: 'gc-error gc-small', role: 'alert' }, error) : null,
          roster.error || permissions.error ? h('p', { className: 'gc-error gc-small' }, roster.error || permissions.error) : null,
          channel.rulesVersion !== 3 ? h('p', { className: 'gc-small' }, '旧频道尚未支持保存执行选项') : null,
          member.linked ? h('p', { className: 'gc-small' }, textFor(ctx, 'member.directSettings')) : h('div', { className: 'gc-member-menu-options' },
            h('label', { className: 'gc-stack' }, textFor(ctx, 'member.model'),
              h('select', {
                value: modelKey, className: 'gc-select', 'aria-label': textFor(ctx, 'member.model'), disabled: optionsDisabled || roster.loading || Boolean(roster.error),
                onChange: event => {
                  const picked = roster.models.find(item => modelValue(item.provider, item.id) === event.target.value)
                  saveOption({ provider: picked?.provider ?? null, model: picked?.id ?? null })
                },
              },
              h('option', { value: '' }, [textFor(ctx, 'member.roleModel'), inheritedModel?.name || inherited.model].filter(Boolean).join(' · ')),
              modelKey && !model ? h('option', { value: modelKey, disabled: true }, selection('model')) : null,
              roster.models.map(item => h('option', {
                key: modelValue(item.provider, item.id), value: modelValue(item.provider, item.id),
              }, [item.providerName || item.provider, item.name || item.id].join(' / '))))),
            h('label', { className: 'gc-stack' }, textFor(ctx, 'member.effort'),
              h('select', {
                value: effort, className: 'gc-select', 'aria-label': textFor(ctx, 'member.effort'), disabled: optionsDisabled || !model?.efforts.length,
                onChange: event => saveOption({ reasoningEffort: event.target.value || null }),
              },
              h('option', { value: '' }, textFor(ctx, 'member.effortDefault')),
              effort && !model?.efforts.some(item => item.id === effort) ? h('option', { value: effort, disabled: true }, effort) : null,
              (model?.efforts ?? []).map(item => h('option', { key: item.id, value: item.id }, item.name || item.id)))),
            h('label', { className: 'gc-stack' }, textFor(ctx, 'member.permission'),
              h('select', {
                value: permission, className: 'gc-select', 'aria-label': textFor(ctx, 'member.permission'), disabled: optionsDisabled || permissions.loading || Boolean(permissions.error),
                onChange: event => saveOption({ permissionPreset: event.target.value || null }),
              },
              h('option', { value: '' }, inherited.permissionPreset
                ? '跟随成员默认 · ' + permissionLabel(ctx, permissions, inherited.permissionPreset)
                : permissionDefaultLabel(ctx, permissions)),
              permission && !permissionRows.some(item => item.value === permission)
                ? h('option', { value: permission, disabled: true }, textFor(ctx, 'member.permissionStale', { value: permission })) : null,
              permissionRows.map(item => h('option', { key: item.value, value: item.value, title: item.description }, item.label)))),
          ),
          member.executionOptionsState?.status === 'pending'
            ? h('p', { className: 'gc-small', role: 'status' }, '已保存，下一轮开始前生效')
            : member.executionOptionsState?.status === 'error'
              ? h('p', { className: 'gc-error gc-small', role: 'alert' }, member.executionOptionsState.error) : null,
          h(MemberIntroductionEditor, { member, busy, run }),
        ),
        h('div', { className: 'gc-member-menu-actions' },
          h('button', {
            className: 'gc-button gc-member-open', type: 'button', disabled: member.ready === false,
            onClick: () => { close(); onOpenSession?.(); ctx.uiWorkspace.openSession(member.sessionId) },
          }, '打开成员会话'),
          !member.removedAt && h('button', {
            className: 'gc-button', type: 'button', disabled: busy || member.ready === false,
            onClick: () => { close(); onOpenSession?.(); onReplace(member) },
          }, textFor(ctx, 'source.replace')),
          h('button', {
            className: 'gc-button gc-member-remove', type: 'button', disabled: busy || member.id === channel.leaderId,
            title: member.id === channel.leaderId ? '请先指定另一位组长' : '移除后保留会话历史',
            onClick: () => { void confirmMemberRemoval(channel, member, run) },
          }, '移除成员'),
        ),
      )
    }

    function useAnchoredPopover(placement) {
      const trigger = React.useRef(null)
      const popover = React.useRef(null)
      const [open, setOpen] = React.useState(false)
      const id = React.useId()
      React.useLayoutEffect(() => {
        const menu = popover.current
        const place = () => {
          const { clientWidth, clientHeight } = document.documentElement
          const anchor = trigger.current.getBoundingClientRect()
          const edge = 8
          const gap = 5
          const width = Math.max(0, Math.min(328, clientWidth - 2 * edge))
          const maxLeft = clientWidth - width - edge
          const preferredHeight = 380
          const rail = placement === 'side' ? trigger.current.closest('.gc-sidebar,.gc-activity-panel')?.getBoundingClientRect() : null
          const side = rail && [rail.right + gap, rail.left - gap - width].find(left => left >= edge && left <= maxLeft)
          const below = clientHeight - anchor.bottom - gap - edge
          const above = anchor.top - gap - edge
          menu.style.width = width + 'px'
          if (clientWidth <= 480 || (side == null && Math.max(above, below) < 200)) {
            Object.assign(menu.style, {
              left: Math.max(edge, (clientWidth - width) / 2) + 'px',
              top: 'auto', bottom: edge + 'px', maxHeight: Math.max(0, clientHeight - 2 * edge) + 'px',
            })
            return
          }
          if (side != null) {
            const top = Math.max(edge, Math.min(anchor.top, clientHeight - edge - preferredHeight))
            Object.assign(menu.style, { left: side + 'px', top: top + 'px', bottom: 'auto', maxHeight: Math.max(0, clientHeight - top - edge) + 'px' })
            return
          }
          const showBelow = below >= preferredHeight || below >= above
          const left = placement === 'below' ? anchor.right - width : anchor.left
          Object.assign(menu.style, {
            left: Math.max(edge, Math.min(left, maxLeft)) + 'px',
            top: showBelow ? anchor.bottom + gap + 'px' : 'auto',
            bottom: showBelow ? 'auto' : clientHeight - anchor.top + gap + 'px',
            maxHeight: Math.max(0, showBelow ? below : above) + 'px',
          })
        }
        const scroller = placement === 'message' ? trigger.current.closest('.gc-messages') : null
        const closeOnScroll = () => { if (menu.matches(':popover-open')) menu.hidePopover() }
        const opening = event => { if (event.newState === 'open') place() }
        const update = () => {
          const shown = menu.matches(':popover-open')
          setOpen(shown)
          if (shown) {
            window.addEventListener('resize', place)
            scroller?.addEventListener('scroll', closeOnScroll)
            return
          }
          window.removeEventListener('resize', place)
          scroller?.removeEventListener('scroll', closeOnScroll)
          // Saving can disable the focused control before the popover closes.
          // Let native focus restoration win unless focus has been lost.
          if (document.activeElement === document.body || menu.contains(document.activeElement)) {
            trigger.current?.focus({ preventScroll: true })
          }
        }
        menu.addEventListener('beforetoggle', opening)
        menu.addEventListener('toggle', update)
        return () => {
          menu.removeEventListener('beforetoggle', opening)
          menu.removeEventListener('toggle', update)
          window.removeEventListener('resize', place)
          scroller?.removeEventListener('scroll', closeOnScroll)
        }
      }, [placement])
      return { trigger, popover, id, open }
    }

    function MemberMenu({ ctx, channel, member, avatarIndex, labels = [], busy, error, run, activity, onOpenSession, onReplace, messageAuthor, sortProps }) {
      const { trigger, popover, id, open } = useAnchoredPopover(messageAuthor ? 'message' : 'side')
      const { quickBindings } = React.useContext(RosterDisplay)
      const triggerClass = messageAuthor ? 'gc-message-avatar-trigger'
        : activity ? 'gc-button gc-activity-member' : 'gc-link gc-roster-entry'
      const statusId = activity?.status ? id + '-status' : undefined
      // rc.3:常驻卡片逐人渲染;无活动状态不再隐藏紧凑卡片
      // (修复零任务频道展开后只剩「暂无动态」、看不到成员头像的问题)
      return h('div', { className: messageAuthor ? 'gc-message-avatar' : 'gc-roster-item' },
        h('button', {
          ref: trigger, type: 'button', className: triggerClass + ' gc-usage-host',
          ...sortProps,
          ...quickBindings(member, sortProps, () => {
            if (popover.current?.matches(':popover-open')) popover.current.hidePopover()
            onOpenSession?.()
          }),
          popoverTarget: id, title: [member.name, textFor(ctx, 'quick.hint'), gcUsageText(ctx, member.usage), sortProps?.['aria-description']].filter(Boolean).join(' · '),
          'aria-controls': id, 'aria-expanded': open,
          'aria-label': [member.name, ...labels, gcUsageText(ctx, member.usage), '成员菜单'].join('，'),
          'aria-describedby': statusId, 'data-gc-usage': gcUsageText(ctx, member.usage),
        },
          h(MemberAvatar, { memberId: member.id, name: messageAuthor ?? member.name, index: avatarIndex, usage: member.usage }),
          messageAuthor ? null : activity ? h('span', { className: 'gc-activity-person' },
            h('strong', null, member.name),
            activity.status ? h('span', {
              id: statusId, className: 'gc-small gc-live-status',
              title: activity.title ?? (typeof activity.status === 'string' ? activity.status : undefined),
            }, activity.status) : null,
          ) : h('span', { className: 'gc-roster-name' }, member.name),
          activity?.suspected ? h('span', { className: 'gc-badge gc-suspect gc-activity-warning', 'data-gc-suspect': 'member' },
            textFor(ctx, 'activity.suspected'))
            : activity?.status ? h('span', { className: 'gc-activity-dot', 'aria-hidden': true }) : null,
          labels.length ? h('span', { className: 'gc-badge' }, labels[0]) : null,
          h('span', { className: 'gc-roster-chevron', 'aria-hidden': true }),
        ),
        h('div', {
          id, ref: popover, popover: 'auto', role: 'region', className: 'gc-member-menu',
          'aria-label': member.name + '的设置',
        }, open ? h(MemberMenuFields, {
          ctx, channel, member, avatarIndex, busy, error, run, onOpenSession, onReplace, close: () => popover.current.hidePopover(),
        }) : null),
      )
    }

    function MemberAvatar({ name, index, usage, memberId, custom }) {
      const display = React.useContext(RosterDisplay)
      const avatar = custom ?? display?.avatars.get(memberId)
      // The golden angle spreads consecutive colors across the hue circle.
      const style = index === undefined ? undefined : {
        '--gc-avatar-hue': (avatar?.hue ?? (260 + index * (180 * (3 - Math.sqrt(5)))) % 360) + 'deg',
      }
      return h('span', { className: 'gc-avatar', style, 'aria-hidden': true },
        h('span', { className: 'gc-avatar-disc' }, avatar?.image
          ? h('img', { src: avatar.image, alt: '', draggable: false }) : avatar?.glyph || firstGlyph(name) || '·'),
        usage === undefined ? null : gcUsageRing(usage))
    }

    // 上下文用量文案:口径为 DSH 原生 tokenMeter.contextPressure(瞬时占用/上下文窗口)。
    function gcUsageText(ctx, usage) {
      if (!usage || !Number.isFinite(usage.pressureTokens) || !Number.isFinite(usage.contextWindow) || usage.contextWindow <= 0) {
        return textFor(ctx, 'avatar.usageUnknown')
      }
      const pct = Math.max(0, Math.min(100, (usage.pressureTokens / usage.contextWindow) * 100))
      return textFor(ctx, 'avatar.usage', {
        used: Math.round(usage.pressureTokens).toLocaleString('en-US'),
        window: Math.round(usage.contextWindow).toLocaleString('en-US'),
        pct: pct >= 99.95 ? '100' : pct.toFixed(1),
      })
    }

    // 进度环(rc.5 圆角方):轨道/已用沿同一圆角方四边与圆角前进,起点顶边中点、顺时针;
    // 空=只有轨道、部分= accent 弧、满= warn 整弧;缺数据=中性虚线框,不猜值。
    const RING_SIDE = 26, RING_RX = 9;
    const RING_PERIMETER = 2 * (RING_SIDE + RING_SIDE) - 8 * RING_RX + 2 * Math.PI * RING_RX;
    function gcUsageRing(usage) {
      const known = usage && Number.isFinite(usage.pressureTokens)
        && Number.isFinite(usage.contextWindow) && usage.contextWindow > 0
      const rectProps = { x: 1, y: 1, width: RING_SIDE, height: RING_SIDE, rx: RING_RX };
      if (!known) {
        return h('svg', { className: 'gc-avatar-ring', viewBox: '0 0 28 28', 'aria-hidden': true },
          h('rect', { ...rectProps, className: 'gc-ring-unknown' }))
      }
      const pct = Math.max(0, Math.min(100, (usage.pressureTokens / usage.contextWindow) * 100))
      return h('svg', { className: 'gc-avatar-ring', viewBox: '0 0 28 28', 'aria-hidden': true },
        h('rect', { ...rectProps, className: 'gc-ring-track' }),
        pct > 0 ? h('rect', {
          ...rectProps,
          className: 'gc-ring-arc' + (pct >= 99.95 ? ' gc-ring-full' : ''),
          strokeDasharray: `${(RING_PERIMETER * pct / 100).toFixed(2)} ${RING_PERIMETER.toFixed(2)}`,
          // rect 路径起点在左上圆角结束处;负偏移把可见弧推到顶边中点
          strokeDashoffset: String(-(RING_SIDE / 2 - RING_RX)),
        }) : null)
    }

    // File references travel as workspace-relative paths. Do not encode them as
    // @member text: the channel parser would treat that as an assignment. The
    // engine validates the same path contract and stores the array separately.
    function normalizeReferencePath(value) {
      if (typeof value !== 'string' || value.length > 512) return ''
      const normalized = value.replaceAll('\\', '/').replace(/^(?:\.\/)+/u, '')
      if (!normalized || normalized.startsWith('/') || /[\p{Cc}\p{Cf}:]/u.test(normalized)) return ''
      const parts = normalized.split('/').filter(part => part && part !== '.')
      if (!parts.length || parts.some(part => part === '..' || /[. ]$/u.test(part))) return ''
      return parts.join('/')
    }

    function referenceName(path) {
      return path.split('/').filter(Boolean).at(-1) || path
    }

    function referenceFullPath(cwd, path) {
      if (!cwd) return path
      const windows = /^[A-Za-z]:[\\/]/u.test(cwd) || cwd.startsWith('\\\\')
      const root = cwd.replace(/[\\/]+$/u, '')
      return `${root}${windows ? '\\' : '/'}${windows ? path.replaceAll('/', '\\') : path}`
    }

    function referenceAddress(sessionId, path) {
      const encoded = path.split('/').map(segment => encodeURIComponent(segment)).join('/')
      return `dsh-resource://file/session/${encodeURIComponent(sessionId)}/${encoded}`
    }

    // Small, text-only Markdown subset. Never parse HTML, instantiate images,
    // evaluate languages, or create URL-bearing DOM attributes from model output.
    function safeMessageUrl(raw) {
      if (!/^https?:\/\//iu.test(raw) || /[\s\\<>"'\u0000-\u001f\u007f]/u.test(raw)) return null
      try {
        const url = new URL(raw)
        return url.username || url.password ? null : url.href
      } catch { return null }
    }

    function messageInline(line) {
      const tokens = []
      // Delimiter-exclusive runs avoid repeated scans on unclosed markers.
      const matchers = /`([^`]+)`|\*\*([^*]+)\*\*|(!?)\[([^\[\]]{1,512})\]\(((?:[^()\s]|\([^()\s]*\))+)\)|<\/?[a-z][\w-]*(?:\s[^<>]*)?>|https?:\/\/[^\s<>"'`]+/giu
      let offset = 0
      for (const match of line.matchAll(matchers)) {
        const [raw, code, bold, image, title, link] = match
        if (match.index > offset) tokens.push({ text: line.slice(offset, match.index) })
        offset = match.index + raw.length
        if (code) tokens.push({ kind: 'code', text: code })
        else if (bold) tokens.push({ kind: 'strong', text: bold })
        else if (image || raw[0] === '<') tokens.push({ text: raw })
        else {
          let destination = link || raw
          if (!link) {
            let end = raw.length
            while (end && /[),.;!?，。；！？、）]/u.test(raw[end - 1])) end--
            if (raw[end] === ')' && raw.includes('(')) end++
            destination = raw.slice(0, end)
          }
          const href = safeMessageUrl(destination)
          if (!href) tokens.push({ text: raw })
          else {
            tokens.push({ kind: 'link', text: title || destination, href })
            if (!link && destination.length < raw.length) tokens.push({ text: raw.slice(destination.length) })
          }
        }
      }
      if (offset < line.length) tokens.push({ text: line.slice(offset) })
      return tokens
    }

    function parseMessageText(text) {
      const blocks = [], plain = []
      let fence, markers = 0
      for (const match of text.matchAll(/([^\r\n]*)(\r\n?|\n|$)/gu)) {
        const [raw, line, eol] = match
        if (!raw) break
        if (fence) {
          const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/u.exec(line)
          if (close && close[1].startsWith(fence.marker)) {
            fence.text = text.slice(fence.start, match.index)
            plain.push(fence.text || eol)
            fence = null
          }
          continue
        }
        const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line)
        if (opening && !(opening[1][0] === '`' && opening[2].includes('`'))) {
          const language = /^[\w+#.-]{1,32}(?=\s|$)/u.exec(opening[2].trim())?.[0] || ''
          fence = { kind: 'fence', language, marker: opening[1], start: match.index + raw.length }
          blocks.push(fence)
          continue
        }
        const heading = /^ {0,3}(#{1,6})[ \t]+/u.exec(line)
        const quote = /^ {0,3}>[ \t]?/u.exec(line)
        const list = /^ {0,3}([-+*]|(\d{1,9})[.)])[ \t]+/u.exec(line)
        const prefix = heading || quote || list
        const content = line.slice(prefix?.[0].length ?? 0)
        const tokens = messageInline(content)
        const kind = heading ? 'h' + Math.min(6, 2 + heading[1].length) : quote ? 'blockquote' : list ? list[2] ? 'ol' : 'ul' : 'div'
        blocks.push({ kind, tokens, number: list?.[2] && Number(list[2]) })
        plain.push(list?.[0] ?? '', tokens.map(token => token.text).join(''), eol)
        markers += tokens.length
      }
      if (fence) { fence.text = text.slice(fence.start); plain.push(fence.text) }
      return { blocks, plain: plain.join(''), markers }
    }

    function messageExcerpt(text, assignment) {
      const preview = assignment ? text.replace(/\s+/gu, ' ') : text
      const length = assignment ? 90 : 220
      if ((!assignment || preview.length <= 90) && text.length <= 1200 && (text.match(/\r\n?|\n/gu)?.length ?? 0) < 18) return ''
      return preview.slice(0, length).replace(/[\ud800-\udbff]$/u, '').replace(/\s+/gu, ' ').trim() + '…'
    }

    function ManualMessageCopy({ ctx, value, close }) {
      const ref = React.useRef(null)
      React.useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        dialog.querySelector('textarea').select()
        return () => dialog.close()
      }, [])
      const label = textFor(ctx, 'md.manual')
      return h('dialog', { ref, className: 'gc-copy-fallback', 'aria-label': label,
        onCancel: event => { event.preventDefault(); close() } },
        h('label', null, label, h('textarea', { className: 'gc-input', value, readOnly: true, spellCheck: false })),
        h('button', { type: 'button', className: 'gc-button', onClick: close }, textFor(ctx, 'md.close')))
    }

    function MessageCopy({ ctx, label, value, plain }) {
      const [fallback, setFallback] = React.useState(null)
      const copy = async () => {
        const text = plain ? parseMessageText(value).plain : value
        try { await navigator.clipboard.writeText(text) }
        catch { setFallback(text); return }
        ctx.contextMenus.notify(textFor(ctx, 'md.done'), true)
      }
      return h(React.Fragment, null,
        h('button', { type: 'button', className: 'gc-link gc-small', onClick: copy }, textFor(ctx, 'md.' + label)),
        fallback !== null ? h(ManualMessageCopy, { ctx, value: fallback, close: () => setFallback(null) }) : null)
    }

    function channelMessageBody(ctx, text, onOpen) {
      const { blocks, markers } = parseMessageText(text)
      // Extremely dense markup should remain readable, not create a huge DOM tree.
      if (blocks.length + markers > 8000) return text
      const inline = tokens => tokens.map(({ kind, text, href }, key) => {
        if (kind === 'strong') return h('strong', { key }, text)
        if (kind === 'code') return h('code', { key, className: 'gc-inline-code' }, text)
        if (kind !== 'link') return text
        if (!onOpen) return text === href ? text : `${text} (${href})`
        const title = textFor(ctx, 'md.open', { url: href })
        return h('button', { key, type: 'button', className: 'gc-message-web-link', title,
          'aria-label': `${text} · ${title}`, onClick: () => onOpen(href) }, text)
      })
      const children = []
      for (let i = 0; i < blocks.length; i++) {
        const { kind, text: code, tokens, language, number } = blocks[i]
        const key = i
        if (kind === 'fence') {
          const label = language || textFor(ctx, 'md.code')
          children.push(h('div', { key, className: 'gc-code-block' },
            h('div', { className: 'gc-code-bar gc-small' }, h('span', null, label),
              h(MessageCopy, { ctx, label: 'copyCode', value: code })),
            h('pre', { tabIndex: 0, 'aria-label': label }, h('code', null, code))))
        } else if (kind === 'ul' || kind === 'ol') {
          const items = []
          for (;;) {
            const item = blocks[i]
            items.push(h('li', { key: i, value: item.number }, inline(item.tokens)))
            if (blocks[i + 1]?.kind !== kind) break
            i++
          }
          children.push(h(kind, { key, start: number }, items))
        } else children.push(h(kind, { key }, tokens.length ? inline(tokens) : h('br')))
      }
      return children
    }

    function ChannelMessageText({ ctx, text, assignment, onOpen }) {
      const openRef = React.useRef(onOpen)
      openRef.current = onOpen
      const linkEnabled = Boolean(onOpen)
      return React.useMemo(() => {
        const body = h('div', { className: 'gc-message-body' },
          channelMessageBody(ctx, text, linkEnabled ? url => openRef.current?.(url) : null))
        const preview = messageExcerpt(text, assignment)
        if (!preview) return body
        return h('details', { className: 'gc-dispatch-details gc-long-message' },
          h('summary', null, h('span', { className: 'gc-expand' }, textFor(ctx, 'md.expand')),
            h('span', { className: 'gc-collapse' }, textFor(ctx, 'md.collapse')), h('bdi', { className: 'gc-excerpt' }, preview)), body)
      }, [ctx, text, assignment, linkEnabled])
    }

    function useChannelSidebar(ctx, channel) {
      const service = ctx.sidebarRight
      const tabs = ctx.sidebarRightTabs
      const browser = React.useSyncExternalStore(
        listener => tabs.subscribe(listener), () => Boolean(tabs.get('browser')), () => false,
      )
      const mounted = service.mounted
      const foreground = React.useSyncExternalStore(mounted.subscribe, mounted.getSnapshot, mounted.getSnapshot)
      const available = Boolean(channel && foreground === channel.sessionId)
      const open = (kind, url) => {
        if (mounted.getSnapshot() !== channel?.sessionId || !channel) return false
        if (kind === 'toggle') service.toggleExpanded()
        else if (kind === 'file') service.openResource(referenceAddress(channel.sessionId, url))
        else service.openTab(kind, url ? { params: { url } } : undefined)
        return true
      }
      return { available, browser, open }
    }

    function FilePreviewModal(props) {
      const { ctx, channel, path, cwd, onClose } = props
      const [state, setState] = React.useState({ loading: true, text: '', image: '', error: '', truncated: false })
      const sectionRef = React.useRef(null)
      useModalBehaviour(sectionRef, onClose, false)
      React.useEffect(() => {
        let alive = true
        const controller = new AbortController()
        const image = /\.(?:png|jpe?g|gif|webp|svg)$/iu.test(path)
        const load = async () => {
          try {
            if (image) {
              const bytes = await ctx.remote.workspaceFiles.readBytes(channel.sessionId, path, {}, controller.signal)
              if (!bytes.ok) throw remoteError(bytes)
              if (!alive) return
              const blob = new Blob([bytes.value.data], { type: /svg$/iu.test(path) ? 'image/svg+xml' : 'application/octet-stream' })
              setState({ loading: false, text: '', image: URL.createObjectURL(blob), error: '', truncated: false })
              return
            }
            let response = await ctx.remote.workspaceFiles.read(channel.sessionId, path, { offset: 1, limit: 5000 }, controller.signal)
            if (!response.ok && ['workspace-file/too-large', 'gateway/bad-request'].includes(response.error.code)) {
              response = await ctx.remote.workspaceFiles.read(channel.sessionId, path, { offset: 1, limit: 500 }, controller.signal)
            }
            if (!response.ok) throw remoteError(response)
            if (!alive) return
            setState({ loading: false, text: response.value.text, image: '', error: '', truncated: !response.value.eof })
          } catch (reason) {
            if (alive && !controller.signal.aborted) {
              setState({ loading: false, text: '', image: '', error: textFor(ctx, 'file.openFailed', { error: errorText(reason) }), truncated: false })
            }
          }
        }
        void load()
        return () => { alive = false; controller.abort() }
      }, [ctx, channel.sessionId, path])
      React.useEffect(() => () => { if (state.image) URL.revokeObjectURL(state.image) }, [state.image])
      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
      }, h('section', {
        className: 'gc-modal gc-file-preview', role: 'dialog', 'aria-modal': true,
        'aria-labelledby': 'gc-file-preview-title', ref: sectionRef, 'data-gc-file-preview': path, 'data-gc-preview-mode': 'panel',
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-file-preview-title' }, referenceName(path)),
          h('button', { type: 'button', className: 'gc-button', onClick: onClose }, '关闭'),
        ),
        h('p', { className: 'gc-small', title: referenceFullPath(cwd, path) }, referenceFullPath(cwd, path)),
        h('p', { className: 'gc-small' }, textFor(ctx, 'file.panelPreview')),
        state.loading ? h('p', { className: 'gc-small' }, textFor(ctx, 'file.loading')) : null,
        state.error ? h('p', { className: 'gc-error', role: 'alert' }, state.error) : null,
        state.image ? h('img', { className: 'gc-file-preview-image', src: state.image, alt: referenceName(path) }) : null,
        state.text ? h('pre', { className: 'gc-file-preview-body' }, state.text) : null,
        state.truncated ? h('p', { className: 'gc-small' }, '内容较长，仅显示开头部分') : null,
      )))
    }

    async function referenceStatus(ctx, sessionId, path) {
      try {
        const response = await ctx.remote.workspaceFiles.stat(sessionId, path, AbortSignal.timeout(10000))
        if (!response.ok) return { status: 'missing', error: `${response.error.code}: ${response.error.message}` }
        return { status: 'ok' }
      } catch (reason) {
        return { status: 'missing', error: errorText(reason) }
      }
    }

    const INLINE_IMAGE_TYPES = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
      webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml',
    }

    function visibleWorkspaceImage(cwd, channelId, absolutePath) {
      if (!cwd || !absolutePath) return false
      const key = value => {
        const normalized = value.replaceAll('\\', '/').replace(/\/+$/u, '')
        return /^(?:[A-Za-z]:|\/\/)/u.test(normalized) ? normalized.toLowerCase() : normalized
      }
      const root = key(cwd) + '/'
      const resolved = key(absolutePath)
      if (!resolved.startsWith(root)) return false
      const [folder, kind, owner] = resolved.slice(root.length).toLowerCase().split('/')
      return folder !== '.dsh-group' || kind !== 'attachments' || owner === channelId.toLowerCase()
    }

    function MessageFileButton({ ctx, sessionId, channelId, cwd, path, onOpen }) {
      const button = React.useRef(null)
      const [preview, setPreview] = React.useState('')
      const extension = /\.([^.\/]+)$/u.exec(path)?.[1].toLowerCase()
      const mediaType = Object.hasOwn(INLINE_IMAGE_TYPES, extension) ? INLINE_IMAGE_TYPES[extension] : ''

      React.useEffect(() => {
        setPreview('')
        if (!sessionId || !channelId || !cwd || !mediaType) return undefined
        const controller = new AbortController()
        let url
        const load = async () => {
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
          try {
            const stat = await ctx.remote.workspaceFiles.stat(sessionId, path, signal)
            if (!stat.ok || !visibleWorkspaceImage(cwd, channelId, stat.value.absolutePath)) return
            const bytes = await ctx.remote.workspaceFiles.readBytes(sessionId, path, {}, signal)
            if (!bytes.ok || signal.aborted || !visibleWorkspaceImage(cwd, channelId, bytes.value.absolutePath)) return
            url = URL.createObjectURL(new Blob([bytes.value.data], { type: mediaType }))
            setPreview(url)
          } catch {
            // The same button still opens the file if an inline preview is unavailable.
          }
        }
        const observer = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return
          observer.disconnect()
          void load()
        }, { rootMargin: '120px' })
        observer.observe(button.current)
        return () => {
          observer.disconnect()
          controller.abort()
          if (url) URL.revokeObjectURL(url)
        }
      }, [ctx, sessionId, channelId, cwd, path, mediaType])

      return h('button', {
        ref: button, type: 'button', className: 'gc-message-file' + (preview ? ' gc-message-file-with-preview' : ''),
        'data-gc-file': path, title: referenceFullPath(cwd, path), 'aria-label': textFor(ctx, 'file.open') + '：' + path,
        onClick: () => { void onOpen(path) },
      },
        preview ? h('img', {
          className: 'gc-message-image', src: preview, alt: referenceName(path),
          decoding: 'async', onError: () => setPreview(''),
        }) : null,
        h('span', { className: 'gc-message-file-name' }, referenceName(path)),
      )
    }

    function MessageFiles(props) {
      const { ctx, files, cwd, sessionId, channelId, onOpen } = props
      const [errors, setErrors] = React.useState({})
      if (!Array.isArray(files) || files.length === 0) return null
      const open = async path => {
        setErrors(current => ({ ...current, [path]: '' }))
        const result = await onOpen(path)
        if (!result.ok) setErrors(current => ({ ...current, [path]: result.error }))
      }
      return h('div', { className: 'gc-message-files', 'data-gc-message-files': '' },
        files.map(path => h(React.Fragment, { key: path },
          h(MessageFileButton, { ctx, sessionId, channelId, cwd, path, onOpen: open }),
          errors[path] ? h('span', { className: 'gc-message-file-error', role: 'alert' }, errors[path]) : null,
        )),
      )
    }

    function attachmentLimit(files, uploads, references) {
      if (files.length + uploads.length + references > 24) return 'file.max'
      if (files.length + uploads.length > 12) return 'file.uploadMax'
      const total = files.reduce((sum, file) => sum + file.size, 0) + uploads.reduce((sum, row) => sum + row.file.size, 0)
      if (total > 50 * 1024 * 1024 || files.some(file => file.size > 20 * 1024 * 1024)) return 'file.uploadSize'
      return ''
    }

    // Only native files. A URL or a drag used to reorder members/channels
    // must never become a local attachment or initiate a network request.
    function hasAttachmentDrag(types) {
      const formats = Array.from(types ?? [])
      return formats.includes('Files') && !formats.some(type => type.startsWith('application/x-dsh-'))
    }

    function droppedAttachmentIssue(entries, fileCount, original, current, enabled) {
      if (!enabled || !current || original !== current) return 'file.dropChanged'
      if (entries.includes('directory')) return 'file.folder'
      if (!fileCount || entries.includes('invalid') || (entries.length && entries.length !== fileCount)) return 'file.dropFailed'
      return ''
    }

    function useAttachmentDrop(ctx, key, channel, enabled, addUploads, busyRef) {
      const [hover, setHover] = React.useState(null)
      const origin = React.useRef(null)
      const reset = React.useCallback(() => { origin.current = null; setHover(null) }, [])
      React.useEffect(() => {
        window.addEventListener('blur', reset)
        window.addEventListener('dragend', reset)
        window.addEventListener('drop', reset)
        return () => {
          window.removeEventListener('blur', reset)
          window.removeEventListener('dragend', reset)
          window.removeEventListener('drop', reset)
        }
      }, [reset])
      const active = () => enabled && key && !busyRef.current && !document.querySelector('dialog:modal')
        && ctx.sidebarRight.mounted.getSnapshot() === channel?.sessionId
      const over = event => {
        if (!hasAttachmentDrag(event.dataTransfer?.types)) return
        event.preventDefault(); event.stopPropagation()
        if (origin.current === null) origin.current = active() ? key : false
        const accepted = active() && origin.current === key
        event.dataTransfer.dropEffect = accepted ? 'copy' : 'none'
        setHover(accepted ? key : null)
      }
      const leave = event => {
        if (origin.current === null || event.currentTarget.contains(event.relatedTarget)) return
        reset()
      }
      const drop = event => {
        const data = event.dataTransfer
        const original = origin.current
        reset()
        if (!hasAttachmentDrag(data?.types)) return
        event.preventDefault(); event.stopPropagation()
        const files = Array.from(data.files ?? [])
        const kinds = Array.from(data.items ?? []).filter(item => item.kind === 'file').map(item => {
          try {
            const entry = item.webkitGetAsEntry?.()
            if (entry?.isDirectory) return 'directory'
            if (entry?.isFile || item.getAsFile()) return 'file'
          } catch { /* no access to the dropped item */ }
          return 'invalid'
        })
        const issue = droppedAttachmentIssue(kinds, files.length, original, key, active())
        if (issue) return ctx.contextMenus.notify(textFor(ctx, issue))
        addUploads(files)
      }
      return { show: Boolean(enabled && key && hover === key), bindings: {
        onDragEnterCapture: over, onDragOverCapture: over, onDragLeaveCapture: leave, onDropCapture: drop,
      } }
    }

    const PASTED_IMAGE_TYPE = /^image\/(png|jpeg|webp|gif)$/iu

    function UploadThumbnail({ file }) {
      const [url, setUrl] = React.useState('')
      React.useEffect(() => {
        if (!PASTED_IMAGE_TYPE.test(file.type)) return
        const preview = URL.createObjectURL(file)
        setUrl(preview)
        return () => URL.revokeObjectURL(preview)
      }, [file])
      return url ? h('img', { className: 'gc-file-chip-preview', src: url, alt: file.name }) : null
    }

    function UploadChips({ ctx, uploads, onRemove, busy }) {
      if (!uploads.length) return null
      return h('div', { className: 'gc-file-chips', 'aria-label': textFor(ctx, 'file.upload') }, uploads.map(upload =>
        h('span', { key: upload.id, className: 'gc-file-chip', title: upload.name,
          'data-gc-upload-chip': '', 'data-status': upload.status },
        h(UploadThumbnail, { file: upload.file }),
        h('span', { className: 'gc-file-chip-name' }, upload.name),
        upload.status === 'checking' ? h('span', { className: 'gc-small', role: 'status' }, textFor(ctx, 'file.uploading')) : null,
        upload.status === 'missing' ? h('span', { className: 'gc-file-warning gc-file-upload-error', role: 'alert' },
          textFor(ctx, 'file.uploadFailed'), ' · ', upload.error) : null,
        h('button', { type: 'button', className: 'gc-file-chip-remove',
          disabled: busy, 'aria-label': textFor(ctx, 'file.removeUpload') + '：' + upload.name, onClick: () => onRemove(upload.id) }, '×'),
        )))
    }

    function SelectedFileChips(props) {
      const { ctx, cwd, files, onRemove, onOpen } = props
      if (!files.length) return null
      return h('div', { className: 'gc-file-chips', 'aria-label': textFor(ctx, 'file.added', { count: files.length }) },
        files.map(file => h('span', {
          key: file.path, className: 'gc-file-chip', 'data-gc-file-chip': file.path, 'data-status': file.status,
          title: referenceFullPath(cwd, file.path),
        },
          h('button', {
            type: 'button', className: 'gc-file-chip-open', title: referenceFullPath(cwd, file.path),
            disabled: file.status === 'checking',
            onClick: () => { void onOpen(file.path) },
          }, h('span', { className: 'gc-file-chip-name' }, referenceName(file.path))),
          file.status === 'checking' ? h('span', { className: 'gc-small' }, textFor(ctx, 'file.checking')) : null,
          file.status === 'missing' ? h('span', { className: 'gc-file-warning' }, textFor(ctx, 'file.stale')) : null,
          h('button', {
            type: 'button', className: 'gc-file-chip-remove', title: textFor(ctx, 'file.remove'),
            'aria-label': `${textFor(ctx, 'file.remove')}：${file.path}`,
            onClick: () => onRemove(file.path),
          }, '×'),
        )),
      )
    }

    function FileReferencePicker(props) {
      const { ctx, channel, cwd, selected, onAdd, onClose } = props
      const [query, setQuery] = React.useState('')
      const [state, setState] = React.useState({ results: [], loading: true, error: '' })
      const sectionRef = React.useRef(null)
      useModalBehaviour(sectionRef, onClose, false)
      React.useEffect(() => {
        let alive = true
        const controller = new AbortController()
        const timer = setTimeout(async () => {
          setState(current => ({ ...current, loading: true, error: '' }))
          try {
            if (!ctx.remote.fileReferences || typeof ctx.remote.fileReferences.list !== 'function') {
              throw new Error('DSH fileReferences Remote 不可用')
            }
            const response = await ctx.remote.fileReferences.list(channel.sessionId, query, controller.signal)
            if (!response.ok) throw remoteError(response)
            const results = (Array.isArray(response.value) ? response.value : [])
              .map(row => ({ path: normalizeReferencePath(row.path), kind: row.kind === 'directory' ? 'directory' : 'file' }))
              .filter(row => row.path)
            if (alive) setState({ results, loading: false, error: '' })
          } catch (reason) {
            if (alive && !controller.signal.aborted) {
              setState({ results: [], loading: false, error: textFor(ctx, 'file.unavailable', { error: errorText(reason) }) })
            }
          }
        }, 140)
        return () => { alive = false; clearTimeout(timer); controller.abort() }
      }, [ctx, channel.sessionId, query])
      const selectedPaths = new Set(selected.map(file => file.path))
      const up = () => {
        const clean = query.replace(/\/+$/u, '')
        const slash = clean.lastIndexOf('/')
        setQuery(slash < 0 ? '' : clean.slice(0, slash))
      }
      const choose = result => {
        if (result.kind === 'directory') {
          setQuery(`${result.path}/`)
          return
        }
        if (!selectedPaths.has(result.path)) onAdd(result.path)
      }
      return modal(h('div', {
        className: 'gc-modal-backdrop',
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
      }, h('section', {
        className: 'gc-modal gc-file-picker', role: 'dialog', 'aria-modal': true,
        'aria-labelledby': 'gc-file-picker-title', ref: sectionRef, 'data-gc-file-picker': '',
      },
        h('div', { className: 'gc-modal-head' },
          h('h2', { className: 'gc-title', id: 'gc-file-picker-title' }, textFor(ctx, 'file.pickerTitle')),
          h('button', { type: 'button', className: 'gc-button', onClick: onClose }, textFor(ctx, 'file.done')),
        ),
        h('p', { className: 'gc-small' }, textFor(ctx, 'file.pickerHint')),
        h('div', { className: 'gc-row', style: { marginTop: 8 } },
          h('input', {
            className: 'gc-input', autoFocus: true, value: query,
            placeholder: textFor(ctx, 'file.search'), 'aria-label': textFor(ctx, 'file.search'),
            onChange: event => setQuery(event.target.value),
          }),
          (query || state.results.some(result => result.kind === 'directory'))
            ? h('button', { type: 'button', className: 'gc-button', onClick: up }, textFor(ctx, 'file.up')) : null,
        ),
        selected.length ? h('p', { className: 'gc-small' }, textFor(ctx, 'file.added', { count: selected.length })) : null,
        state.loading ? h('p', { className: 'gc-small' }, textFor(ctx, 'file.loading')) : null,
        state.error ? h('p', { className: 'gc-error', role: 'alert' }, state.error) : null,
        h('div', { className: 'gc-file-picker-list', 'data-gc-file-results': '' },
          state.results.map(result => h('button', {
            key: `${result.kind}:${result.path}`, type: 'button', className: 'gc-file-result',
            'data-gc-file-option': result.path, 'data-gc-file-kind': result.kind,
            title: referenceFullPath(cwd, result.path),
            disabled: result.kind === 'file' && selectedPaths.has(result.path),
            onClick: () => choose(result),
          },
            h('span', { className: 'gc-file-result-kind' }, result.kind === 'directory' ? textFor(ctx, 'file.directory') : 'FILE'),
            h('span', { className: 'gc-file-result-path' }, result.path + (result.kind === 'directory' ? '/' : '')),
            h('span', { className: 'gc-file-result-state' }, result.kind === 'directory' ? '›' : (selectedPaths.has(result.path) ? '✓' : '+')),
          )),
          !state.loading && !state.error && state.results.length === 0 ? h('p', { className: 'gc-small' }, textFor(ctx, 'file.empty')) : null,
        ),
      )))
    }

    function registerChannelSessions(ctx) {
      // The host right sidebar follows the foreground session. Supply the channel
      // as the center panel only while its anchor session is in the foreground.
      const mounted = ctx.sidebarRight.mounted
      const sessions = ctx.sessions.list
      let disposePanel
      const sync = () => {
        const sessionId = mounted.getSnapshot()
        const row = sessionId && sessions.getSnapshot().byId[sessionId]
        const inferred = row?.projectionValues?.agentPreset === 'group-channel'
          ? row.id.match(/^(?:session|channel)-(.+)$/u)?.[1] : undefined
        const channelId = channelSessions.get(sessionId) || inferred
        const seated = Boolean(channelId && CHANNEL_ID.test(channelId))
        if (seated && !disposePanel) {
          disposePanel = ctx.slots.register({ name: 'main', key: 'conversation', priority: -100 }, props => {
            const surfaceId = React.useSyncExternalStore(mounted.subscribe, mounted.getSnapshot, mounted.getSnapshot)
            return surfaceId ? h(ChannelPanel, { ...props, ctx, surfaceSessionId: surfaceId }) : null
          })
        } else if (!seated && disposePanel) {
          disposePanel()
          disposePanel = undefined
        }
      }
      const stopMounted = mounted.subscribe(sync)
      const stopSessions = sessions.subscribe(sync)
      sync()
      return () => { stopMounted(); stopSessions(); disposePanel?.() }
    }

    function MissingChannel({ ctx, sessionId, channels, sessions, workspaces, onCreate }) {
      const [saving, setSaving] = React.useState(false)
      const [failure, setFailure] = React.useState('')
      const id = channelSessions.get(sessionId) || sessionId.match(/^(?:session|channel)-(.+)$/u)?.[1]
      const workspace = workspaces.items.find(item => item.sessionIds.includes(sessionId))
      const archived = workspaces.archivedSessionIds.includes(sessionId)
      const title = sessions.byId[sessionId]?.displayTitle || sessions.byId[sessionId]?.title || '当前频道'
      const available = channels.rows.filter(item => item.channel && item.channel.sessionId !== sessionId
        && !item.error && !workspaces.archivedSessionIds.includes(item.channel.sessionId))
      const missing = CHANNEL_ID.test(id) && workspace && channels.readable?.includes(workspace.workspaceId)
        && !channels.rows.some(item => item.workspaceId === workspace.workspaceId && item.id === id)
      const refresh = () => {
        setFailure('')
        appStore.update({ refreshToken: appStore.snapshot.refreshToken + 1 })
      }
      const archive = async () => {
        if (saving || !missing || !window.confirm(`归档「${title}」的失效入口？\n\n只归档这个频道入口，解除它对成员的占用。不会删除成员会话或文件。\n如果目录只是暂时移走，请取消并先恢复目录。`)) return
        setSaving(true)
        setFailure('')
        try {
          await runCommand(ctx, sessionId, { op: 'archive-missing', channelId: id, confirm: true })
          removeComposerDraft(ctx, workspace.workspaceId, id, sessionId)
          saveChannelNav(ctx, changeChannelNav(appStore.snapshot.channelNav, 'remove', navKey({ workspaceId: workspace.workspaceId, channel: { id, sessionId } })))
          channelSessions.delete(sessionId)
          refresh()
          const current = ctx.sidebarRight.mounted.getSnapshot()
          if (!current || current === sessionId) {
            openChannel('')
            ctx.layout.selectPanel(PANEL)
          }
        } catch (reason) { setFailure(errorText(reason)) }
        finally { setSaving(false) }
      }
      const checking = channels.loading && !saving
      return h('section', { className: 'gc-recovery', 'aria-label': '频道恢复' },
        h('h2', { className: 'gc-title' }, title),
        workspace ? h('p', { className: 'gc-small' }, workspace.title || workspace.path) : null,
        h('strong', { role: 'status' }, saving ? '正在归档…' : checking ? '正在检查频道…' : missing ? '找不到这个频道的记录' : '暂时无法读取这个频道'),
        !checking && h('p', null, missing
          ? '请从回收站或备份将 .dsh-group 恢复到原工作区，再重新检查。若缺失期间重启过 DSH，恢复后需再次重启。'
          : '请检查工作区连接、访问权限和频道文件是否完整。未确认记录缺失，不会解除成员关联。'),
        missing && !checking && h('p', { className: 'gc-small' }, archived
          ? '这个入口已归档。如果成员仍被占用，请先取消归档再处理。'
          : '确认不再使用旧频道时，可归档失效入口并释放成员，原单聊会保留。'),
        failure ? h('p', { className: 'gc-error', role: 'alert' }, failure) : null,
        h('div', { className: 'gc-recovery-actions' },
          h('button', { className: 'gc-button gc-primary', type: 'button', disabled: saving || checking, onClick: refresh }, '重新检查'),
          h('button', { className: 'gc-button', type: 'button', disabled: saving, onClick: onCreate }, '新建小组'),
          missing && !checking && !archived ? h('button', {
            className: 'gc-button gc-archive-missing', type: 'button', disabled: saving, onClick: () => { void archive() },
          }, '归档失效入口') : null,
        ),
        !checking && h(Diagnostics, { ctx, workspace, archived, missing }),
        available.length ? h('label', null, '切换频道 ', h('select', {
          className: 'gc-select', disabled: saving, value: '', onChange: event => {
            const item = available.find(r => r.id === event.target.value)
            if (item) openChannelSession(ctx, item.channel)
          },
        }, h('option', { value: '', disabled: true }, '选择其他频道'), available.map(item =>
          h('option', { key: item.id, value: item.id }, `${item.channel.name} · ${item.workspaceName}`)))) : null,
      )
    }

    function RenameChannelDialog({ ctx, target, onClose, onSave, busy }) {
      const ref = React.useRef(null)
      const titleId = React.useId()
      const [name, setName] = React.useState(target.name)
      const [failure, setFailure] = React.useState('')
      React.useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        dialog.querySelector('input').select()
        return () => dialog.close()
      }, [])
      const valid = name.trim() && name.trim() !== target.name
      return h('dialog', { ref, className: 'gc-rename-dialog', 'aria-labelledby': titleId,
        onCancel: event => { event.preventDefault(); if (!busy) onClose() },
      }, h('form', { onSubmit: async event => {
        event.preventDefault()
        if (busy || !valid) return
        setFailure('')
        try { if (await onSave(name.trim())) onClose() } catch (reason) { setFailure(errorText(reason)) }
      } },
        h('h2', { id: titleId, className: 'gc-title' }, textFor(ctx, 'channel.rename')),
        h('div', { className: 'gc-small' }, `${target.name} · ${target.cwd}`),
        h('label', { className: 'gc-stack' }, textFor(ctx, 'channel.name'),
          h('input', { className: 'gc-input', maxLength: 80, required: true, value: name, disabled: busy,
            onChange: event => setName(event.target.value) })),
        failure ? h('p', { role: 'alert', className: 'gc-error' }, failure) : null,
        h('div', { className: 'gc-modal-actions' },
          h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: onClose }, textFor(ctx, 'channel.cancel')),
          h('button', { type: 'submit', className: 'gc-button gc-primary', disabled: busy || !valid }, textFor(ctx, 'channel.save')),
        ),
      ))
    }

    function ChannelNavigation({ ctx, nav, menuBindings, moreButton, arrangeNav, busy }) {
      const navDrag = React.useRef(null)
      const [navDrop, setNavDrop] = React.useState(null)
      const t = (key, params) => textFor(ctx, `nav.${key}`, params)
      const count = n => n > 99 ? '99+' : n
      const indicators = (unread, waiting) => [
        unread && textFor(ctx, 'read.unread', { count: unread }), waiting && textFor(ctx, 'read.waiting', { count: waiting }),
      ].filter(Boolean)
      const stop = () => { navDrag.current = null; setNavDrop(null) }
      const dragSource = target => {
        const src = nav.entries.get(navDrag.current)
        return src && !busy && src !== target && src.group === target.group ? src : null
      }
      const renderEntry = entry => {
        const { row: item, group, selected, unread, waiting, key } = entry
        const running = activeCount(item.channel)
        const movable = !busy && group.items.length > 1
        const label = [item.channel.name, group.pinned && t('pinned'), entry.workspace, item.channel.cwd,
          ...indicators(unread, waiting), running && textFor(ctx, 'read.active', { count: running }), movable && t('drag'),
        ].filter(Boolean).join(' · ')
        const source = navDrop === key && dragSource(entry)
        return h('div', {
          key, className: 'gc-nav-row', 'data-nav-key': key,
          'data-drop': source ? source.index > entry.index ? 'before' : 'after' : undefined,
          onDragOver: event => {
            if (!dragSource(entry)) return
            event.preventDefault(); event.stopPropagation()
            event.dataTransfer.dropEffect = 'move'
            setNavDrop(key)
          },
          onDragLeave: event => { if (!event.currentTarget.contains(event.relatedTarget)) setNavDrop(null) },
          onDrop: event => {
            const dragged = dragSource(entry)
            if (!dragged) return
            event.preventDefault(); event.stopPropagation(); stop()
            arrangeNav(dragged, 'drag', key)
          },
        }, h('button', {
          type: 'button', ...menuBindings(item), draggable: movable,
          onDragStart: event => {
            if (!movable) { event.preventDefault(); return }
            navDrag.current = key
            event.stopPropagation()
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('application/x-dsh-group-channel', 'sort')
          },
          onDragEnd: stop,
          className: 'gc-link gc-nav-entry' + (selected ? ' gc-active' : ''),
          'aria-label': item.channel.name, 'aria-description': label,
          'aria-current': selected ? 'true' : undefined, title: label,
          onClick: () => selected ? openChannel(item.id) : openChannelSession(ctx, item.channel),
        },
          h('span', { className: 'gc-channel-mark' + (unread ? ' gc-unread' : ''), 'aria-hidden': true }, unread ? count(unread) : '#'),
          h('span', { className: 'gc-nav-text' },
            h('span', { className: 'gc-nav-title' }, item.channel.name),
            waiting || group.pinned ? h('span', { className: 'gc-nav-meta' },
              waiting ? h('span', { className: 'gc-nav-await' }, textFor(ctx, 'read.waiting', { count: waiting })) : null,
              group.pinned ? h('span', { className: 'gc-small' }, entry.workspace) : null,
            ) : null,
          ),
          running ? h('span', { className: 'gc-badge' }, count(running)) : null,
        ), moreButton(item))
      }
      return h('nav', { className: 'gc-nav-list', 'aria-label': t('list'), onDragEnd: stop },
        nav.sections.map(group => {
          const name = group.pinned ? t('pinned') : group.label
          const description = [name, !group.pinned && group.items[0].row.channel.cwd, t('count', { count: group.items.length }),
            group.current && t('current', { name: group.current }), ...indicators(group.unread, group.waiting),
          ].filter(Boolean).join(' · ')
          const heading = group.pinned ? h('div', { className: 'gc-nav-heading gc-pinned' }, name)
            : h('button', {
              type: 'button', className: 'gc-link gc-nav-heading', 'data-current': group.current ? '' : undefined,
              'aria-expanded': !group.collapsed, title: description, 'aria-label': description,
              onClick: () => saveChannelNav(ctx, changeChannelNav(appStore.snapshot.channelNav, group.collapsed ? 'expand' : 'collapse', group.id)),
            },
              h('span', { 'aria-hidden': true }, group.collapsed ? '▸' : '▾'),
              h('span', { className: 'gc-nav-title' }, name),
              group.collapsed && group.unread ? h('span', { className: 'gc-nav-count', 'data-unread': '' }, count(group.unread)) : null,
              group.collapsed && group.waiting ? h('span', { className: 'gc-nav-count', 'data-waiting': '' }, '!' + count(group.waiting)) : null,
              group.collapsed && (group.unread || group.waiting) ? null : h('span', { className: 'gc-nav-count' }, group.items.length),
            )
          return h('div', { className: 'gc-nav-group', key: group.pinned ? 'pinned' : `workspace:${group.id}`, role: 'group', 'aria-label': name },
            heading, !group.collapsed && h('div', { className: 'gc-nav-items' }, group.items.map(renderEntry)))
        }),
      )
    }

    // Per-window presentation and unsent text only. Neither lounge mode uses
    // the Work composer, broadcast, upload receipts, or local draft storage.
    const loungeSessions = new Map()
    function loungeSession(key) {
      if (!loungeSessions.has(key)) {
        const draft = () => ({ text: '', limit: 5, memberId: '', fresh: false, revision: 0 })
        loungeSessions.set(key, { mode: 'work', seminar: draft(), chat: draft() })
      }
      return loungeSessions.get(key)
    }

    // A successful command can precede the next directory snapshot. In this
    // gap switching away must pause the *new* round, not the one still drawn.
    function loungeReceipt(args, round, operations = []) {
      const running = ['start', 'resume', 'summarize'].includes(args.action) || args.action === 'interject' && round?.status === 'running'
      return { id: args.id, roundId: args.action === 'start' ? args.id : args.roundId, running, previous: operations.at(-1)?.id }
    }

    function loungePending(channel, input) {
      const receipt = input?.receipt, ops = channel.loungeOperations ?? []
      if (!receipt || ops.some(op => op.id === receipt.id)) return null
      // A long absence may outlive the Host's bounded replay log.
      if (ops.length >= 128 && !ops.some(op => op.id === receipt.previous)) return null
      return receipt
    }

    function loungePauseTarget(channel, mode, input) {
      const pending = loungePending(channel, input)
      if (pending) return pending.running ? pending.roundId : null
      const round = channel.lounges?.[mode]?.round
      return round?.status === 'running' ? round.id : null
    }

    function loungeView(channel, mode, archived, input) {
      const room = channel.lounges?.[mode]
      const round = room?.round
      const running = round?.status === 'running', paused = round?.status === 'paused'
      const open = running || paused
      const choices = channel.members.filter(m => m.ready && !m.removedAt && !m.sessionDeletedAt && !archived.includes(m.sessionId))
      const leader = choices.find(m => m.id === channel.leaderId)
      const other = mode === 'chat' ? 'seminar' : 'chat'
      const blocked = channel.lounges?.[other]?.round?.status === 'running'
      const remaining = open ? Math.max(0, round.limit - round.used) : input.limit
      const summaryOnly = mode === 'seminar' && (remaining === 1 || open && round.summarizing === true)
      const context = JSON.stringify([round?.id, round?.status, round?.revision])
      const outdated = Boolean(input.text && input.context && input.context !== context)
      const missing = Boolean(!summaryOnly && input.memberId && !choices.some(m => m.id === input.memberId))
      const unavailable = channel.rulesVersion !== 3 || archived.includes(channel.sessionId) || !leader
      const reason = blocked ? 'foreign' : unavailable ? 'lead' : !remaining ? 'exhausted' : missing ? 'missing' : ''
      const action = open ? 'interject' : 'start'
      return { room, messages: room?.messages ?? [], round, running, paused, open, choices, leader, blocked,
        action, remaining, summaryOnly, reason, missing, context, outdated,
        canPromote: !blocked && !running && !unavailable,
        canResume: paused && !blocked && !unavailable && !missing && remaining > 0,
        canSummarize: open && mode === 'seminar' && !blocked && !unavailable && remaining > 0,
        canSend: !reason && Number.isInteger(input.limit) && input.limit >= 1 && input.limit <= 10
          && input.text.length <= 2000 && Boolean(input.text.trim()),
      }
    }

    function loungeSubmit(mode, view, input) {
      if (!view.canSend) return null
      return { op: 'lounge', mode, action: view.action, roundId: view.round?.id ?? null, text: input.text.trim(),
        ...(view.open ? { expectedStatus: view.round.status, revision: view.round.revision } : {}),
        ...(!view.summaryOnly && input.memberId ? { memberId: input.memberId } : {}),
        ...(!view.open ? { limit: input.limit, ...(input.fresh ? { fresh: true } : {}) } : {}) }
    }

    function loungePromotion(mode, view, target, text) {
      if (!view.canPromote || target.leaderId !== view.leader?.id || target.leaderName !== view.leader.name
        || target.roundId !== (view.round?.id ?? null) || !text.trim() || text.length > 4000
        || !view.messages.some(m => m.id === target.id && !m.promotedId && m.text === target.text)) return null
      return { op: 'lounge', mode, action: 'promote', roundId: target.roundId, messageId: target.id,
        text: text.trim(), confirm: true, leaderId: target.leaderId }
    }

    function loungeRequest(draft, args) {
      const signature = JSON.stringify(args)
      if (draft.request?.signature !== signature) draft.request = { signature, id: crypto.randomUUID() }
      return { ...args, id: draft.request.id }
    }

    function LoungePromotionDialog({ ctx, mode, channel, view, target, busy, error, run, close }) {
      const t = (key, params) => textFor(ctx, 'lounge.' + key, params)
      const dialog = React.useRef(null), heading = React.useId()
      const [text, setText] = React.useState(target.text)
      const request = React.useRef({})
      const args = loungePromotion(mode, view, target, text)
      const dismiss = () => { if (!busy && (text === target.text || window.confirm(t('discard')))) close() }
      React.useLayoutEffect(() => {
        const el = dialog.current
        el.showModal()
        el.querySelector('textarea')?.focus()
        return () => el.close()
      }, [])
      const confirm = async () => {
        if (!args || busy) return
        if (await run(loungeRequest(request.current, args))) {
          ctx.contextMenus.notify(t('promoted'), true)
          close()
        }
      }
      return h('dialog', { ref: dialog, className: 'gc-modal gc-promote', 'aria-labelledby': heading,
        onCancel: event => { event.preventDefault(); dismiss() } },
        h('div', { className: 'gc-modal-head' }, h('h2', { className: 'gc-title', id: heading }, t('review'))),
        h('strong', null, t('target', { channel: channel.name, name: target.leaderName })),
        h('p', null, t('scope')),
        h('label', { className: 'gc-stack' }, t('task') + ` · ${text.length}/4000`,
          h('textarea', { rows: 7, className: 'gc-input', disabled: busy, value: text, maxLength: 4000,
            onChange: event => setText(event.target.value) })),
        text.length > 4000 ? h('p', { className: 'gc-error' }, t('long', { max: 4000 }))
          : !args && text.trim() ? h('p', { className: 'gc-error', role: 'alert' }, t('stale')) : null,
        error && h('p', { className: 'gc-error', role: 'alert' }, error),
        h('div', { className: 'gc-modal-actions' },
          h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: dismiss }, textFor(ctx, 'channel.cancel')),
          h('button', { type: 'button', className: 'gc-button gc-primary', disabled: busy || !args, onClick: confirm }, t('confirm'))))
    }

    function LoungeModes({ ctx, channel, mode, busy, change }) {
      const t = (key, params) => textFor(ctx, 'lounge.' + key, params)
      const active = ['seminar','chat'].find(id => channel.lounges?.[id]?.round?.status === 'running')
      return h('div', { className: 'gc-modes' },
        h('div', { className: 'gc-mode-switch', role: 'group', 'aria-label': t('modes') },
          ['work','seminar','chat'].map(id => {
            const status = channel.lounges?.[id]?.round?.status
            const label = status === 'running' || status === 'paused' ? t(status === 'running' ? 'active' : 'pausedTab', { mode: t(id) }) : t(id)
            return h('button', { key: id, className: 'gc-button', type: 'button', 'aria-pressed': mode === id, 'aria-label': label,
              'data-running': status === 'running' || undefined, disabled: busy,
              title: active === mode && id !== mode ? t('switch') : t(id + 'Hint'), onClick: () => change(id) }, t(id))
          })),
        active ? h('span', { className: 'gc-small gc-mode-active' }, t('active', { mode: t(active) }), active === mode && ' · ' + t('switch'))
          : h('span', { className: 'gc-small gc-mode-caption' }, t(mode + 'Hint')))
    }

    function LoungePanel({ ctx, channel, mode, input, archived, busy, error, clearError, run, speakerRef, viewTask, avatarIndexes, onOpen }) {
      const t = (key, params) => textFor(ctx, 'lounge.' + key, params)
      const view = loungeView(channel, mode, archived, input)
      const { messages, round, choices, leader, running, paused, open, summaryOnly } = view
      const [target, setTarget] = React.useState(null)
      const [away, setAway] = React.useState(false)
      const [, redraw] = React.useReducer(n => n + 1, 0)
      const field = React.useRef(null), scroll = React.useRef(null), list = React.useRef(null)
      const pinned = React.useRef(true), composing = React.useRef(false)
      const syncing = Boolean(loungePending(channel, input))
      const locked = busy || syncing
      const edit = patch => {
        if (Object.hasOwn(patch, 'text') && (!input.text || !patch.text)) input.context = patch.text ? view.context : null
        Object.assign(input, patch, { revision: input.revision + 1 })
        if (error) clearError()
        redraw()
      }
      React.useImperativeHandle(speakerRef, () => ({ choose(id) {
        if (locked || composing.current || summaryOnly || target || !choices.some(m => m.id === id)) return false
        edit({ memberId: id })
        field.current?.focus({ preventScroll: true })
        return true
      } }))
      const latest = () => {
        const node = scroll.current
        if (!node || !node.clientHeight) return
        pinned.current = true
        node.scrollTop = node.scrollHeight
        setAway(false)
      }
      const position = () => {
        const node = scroll.current
        if (!node?.clientHeight) return
        pinned.current = nearLatest(node)
        setAway(!pinned.current)
      }
      React.useLayoutEffect(() => {
        if (pinned.current) latest()
        if (typeof ResizeObserver !== 'function') return
        const observer = new ResizeObserver(() => { if (pinned.current) latest(); else position() })
        observer.observe(scroll.current)
        observer.observe(list.current)
        return () => observer.disconnect()
      }, [messages.at(-1)?.id])
      const send = async () => {
        const args = loungeSubmit(mode, view, input)
        if (!args || locked || composing.current) return
        if (view.outdated && !window.confirm(t('reconfirm'))) return
        const payload = loungeRequest(input, args), revision = input.revision
        if (await run(payload)) {
          if (input.revision === revision) Object.assign(input, { text: '', memberId: '', fresh: false, request: null, context: null })
          redraw()
        }
        if (ctx.sidebarRight.mounted.getSnapshot() === channel.sessionId && !document.querySelector('dialog:modal')) field.current?.focus({ preventScroll: true })
      }
      const control = (action, disabled = false) => h('button', { className: 'gc-button', type: 'button', disabled: locked || disabled,
        onClick: async () => {
          const pick = action === 'resume' && !summaryOnly && input.memberId
          if (await run({ op: 'lounge', mode, action, roundId: round.id, expectedStatus: round.status, revision: round.revision,
            ...(pick ? { memberId: pick } : {}), id: crypto.randomUUID() }) && pick) edit({ memberId: '' })
        } }, t(action))
      const name = choices.find(m => m.id === round?.speakerId)?.name
      const submitLabel = open ? t(paused ? 'append' : 'interject') : t('start', { mode: t(mode) })
      const reason = view.reason || (view.outdated ? 'recheck' : open ? paused ? 'keepPaused' : 'break' : '')
      return h('section', { className: 'gc-lounge', 'aria-label': t(mode) },
        round && h('div', { className: 'gc-lounge-controls' },
          h('div', { className: 'gc-lounge-state', role: 'status' }, h('strong', null, t(round.status)),
            [t('calls', round), round.skipped && t('skip', { count: round.skipped }), round.reportedCalls ? t(round.reportedCalls < round.used ? 'partial' : 'tokens', { count: round.tokens }) : t('unknown'),
              running && name && t('speaking', { name })].filter(Boolean).join(' · ')),
          running && control('pause'), paused && control('resume', !view.canResume),
          open && mode === 'seminar' && control('summarize', !view.canSummarize), open && control('end'),
          round.error && h('div', { role: 'alert', className: 'gc-error' }, round.error)),
        h('div', { className: 'gc-message-area' },
          h('div', { className: 'gc-messages', ref: scroll, onScroll: position,
            onClickCapture: e => {
              if (!e.target.closest('details.gc-long-message > summary')) return
              pinned.current = false
              requestAnimationFrame(position)
            } },
            h('div', { className: 'gc-reading-column', ref: list },
              !messages.length && h('div', { className: 'gc-lounge-intro' }, h('h3', null, t(mode + 'Intro')), h('p', null, t(mode + 'Prompt'))),
              messages.map((message, index) => {
                const mine = message.author.kind === 'user', author = message.author.name
                return h(React.Fragment, { key: message.id },
                  index > 0 && messages[index - 1].roundId !== message.roundId && h('div', { className: 'gc-lounge-round' }, t('new')),
                  h('article', { className: 'gc-message' + (mine ? ' gc-mine' : ''), 'data-summary': message.summary || undefined },
                    h('header', { className: 'gc-message-meta' },
                      !mine && h('span', { className: 'gc-message-avatar' }, h(MemberAvatar, { memberId: message.author.id, name: author, index: avatarIndexes.get(message.author.id) })),
                      h('span', { className: 'gc-author' }, author), message.summary && h('span', { className: 'gc-badge' }, t('summary')),
                      h('span', { className: 'gc-message-time' }, timeLabel(message.at))),
                    h(ChannelMessageText, { ctx, text: message.text, onOpen }),
                    h('div', { className: 'gc-message-links' },
                      h(MessageCopy, { ctx, label: 'copyText', value: message.text, plain: true }),
                      h(MessageCopy, { ctx, label: 'copyRaw', value: message.text }),
                      message.promotedId ? h('button', { className: 'gc-link gc-small', type: 'button', disabled: busy,
                        onClick: () => viewTask(message.promotedId) }, t('view'))
                        : h('button', { className: 'gc-link gc-small', type: 'button', disabled: locked || !view.canPromote,
                          'aria-haspopup': 'dialog', title: t(!leader ? 'lead' : !view.canPromote ? 'blocked' : 'promote'),
                          onClick: () => { clearError(); setTarget({ id: message.id, text: message.text, roundId: round?.id ?? null,
                            leaderId: leader.id, leaderName: leader.name }) } }, t('promote')))))
              }))),
          away && h('button', { type: 'button', className: 'gc-button gc-latest', onClick: latest }, textFor(ctx, 'read.latest'))),
        h('footer', { className: 'gc-composer gc-lounge-composer' },
          h('details', { className: 'gc-lounge-note' }, h('summary', null, t('privacy')), h('p', null, t('detail')), h('p', null, t('cost'))),
          h('div', { className: 'gc-lounge-line' },
            summaryOnly ? h('span', { className: 'gc-small' }, t('onlySummary'))
              : h('label', null, t(running ? 'onSend' : paused ? 'next' : 'first'), h('select', { className: 'gc-select', value: input.memberId, disabled: locked,
                onChange: e => edit({ memberId: e.target.value }) },
                h('option', { value: '' }, t(paused ? 'scheduled' : 'auto')), view.missing && h('option', { value: input.memberId, disabled: true }, t('missing')),
                choices.map(m => h('option', { key: m.id, value: m.id }, m.name)))),
            !open && h('label', null, t('limit'), h('select', { className: 'gc-select', disabled: locked, value: input.limit,
              onChange: e => edit({ limit: Number(e.target.value) }) }, Array.from({ length: 10 }, (_, i) => h('option', { value: i + 1, key: i }, i + 1)))),
            !open && messages.length > 0 && h('label', { title: t('freshHint') }, h('input', { type: 'checkbox', disabled: locked,
              checked: input.fresh, onChange: e => edit({ fresh: e.target.checked }) }), t('fresh'))),
          h('textarea', { className: 'gc-input', rows: 2, ref: field, value: input.text, maxLength: 2000, readOnly: busy,
            placeholder: t(open ? 'moreText' : 'newText', { mode: t(mode) }), 'aria-label': submitLabel,
            onCompositionStart: () => { composing.current = true }, onCompositionEnd: () => { composing.current = false },
            onChange: e => edit({ text: e.target.value }),
            onPaste: e => { if (e.clipboardData?.files?.length) { e.preventDefault(); ctx.contextMenus.notify(t('nowork')) } },
            onKeyDown: e => {
              if (e.key !== 'Enter' || composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
              e.stopPropagation()
              if (e.shiftKey) return
              e.preventDefault()
              const el = e.currentTarget
              if (e.ctrlKey || e.metaKey || e.altKey) {
                if (!busy && el.value.length - el.selectionEnd + el.selectionStart < 2000) {
                  el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end'); edit({ text: el.value })
                }
              } else if (!e.repeat && !view.outdated) void send()
            } }),
          h('div', { className: 'gc-lounge-line gc-lounge-footer' },
            h('span', { className: 'gc-small' }, syncing ? t('sync') : reason ? t(reason) : textFor(ctx, 'composer.hint')),
            h('span', { className: 'gc-small' }, `${input.text.length}/2000`),
            h('button', { type: 'button', className: 'gc-button gc-primary', disabled: locked || !view.canSend, onClick: send }, submitLabel)),
          h('span', { className: 'gc-small' }, t('background'), running && ' · ' + t('blocked')),
          error && !target && h('div', { role: 'alert', className: 'gc-error' }, error)),
        target && h(LoungePromotionDialog, { ctx, mode, channel, view, target, busy, error, run,
          close: () => { setTarget(null); clearError() } }))
    }

    function ChannelPanel(props) {
      const sessions = props.useSessions(value => value)
      const reminderStatuses = props.useSessionStatus(value => value)
      const workspaces = props.useWorkspaces(value => value)
      const channels = useChannels(props.ctx, sessions, workspaces)
      const appState = useAppState()
      const navigationId = React.useId()
      const { getTriggerProps } = props.useContextMenu()
      const [renameTarget, setRenameTarget] = React.useState(null)
      const menuHandler = React.useRef(null)
      const menuOrigin = React.useRef(null)
      const [busy, setBusy] = React.useState(false)
      const busyRef = React.useRef(false)
      const [error, setError] = React.useState('')
      const [questionAnswers, setQuestionAnswers] = React.useState({})
      const [quoteTarget, setQuoteTarget] = React.useState(null)
      const [highlighted, setHighlighted] = React.useState('')
      const [jumpFeedback, setJumpFeedback] = React.useState('')
      const highlightTimer = React.useRef(null)
      const [cancelReasons, setCancelReasons] = React.useState({})
      const [historyOpen, setHistoryOpen] = React.useState(false)
      const [searchSession, setSearchSession] = React.useState(null)
      const [taskJump, setTaskJump] = React.useState(null)
      const [taskFocusChannelId, setTaskFocusChannelId] = React.useState(null)
      const [dialog, setDialog] = React.useState(false)
      const [settingsView, setSettingsView] = React.useState(null)
      const [filePicks, setFilePicks] = React.useState({})
      const [uploadsByChannel, setUploadsByChannel] = React.useState({})
      const uploadControllers = React.useRef(new Map())
      const uploadInput = React.useRef(null)
      const [filePickerOpen, setFilePickerOpen] = React.useState(false)
      const [previewFile, setPreviewFile] = React.useState(null)
      const sendIds = React.useRef({})
      const messagesRef = React.useRef(null)
      const readingColumnRef = React.useRef(null)
      const { counts: readCounts, update: updateReads } = useChannelReads(channels.rows)
      const [readingHistory, setReadingHistory] = React.useState(false)
      const timelineAtEnd = React.useRef(true)
      const pinnedTimelineSize = React.useRef(null)
      const scrollToLatest = React.useCallback(() => {
        const container = messagesRef.current
        if (!container?.clientHeight || !container.clientWidth) {
          pinnedTimelineSize.current = null
          return
        }
        if (readingColumnRef.current?.firstElementChild?.classList.contains('gc-start')) return
        container.scrollTo({ top: container.scrollHeight, behavior: 'instant' })
        pinnedTimelineSize.current = { height: container.clientHeight, content: container.scrollHeight, top: container.scrollTop }
      }, [])
      const displayedChannel = React.useRef(null)
      const channelId = appState.selectedChannelId
      const row = props.surfaceSessionId
        ? channels.rows.find(item => item.channel?.sessionId === props.surfaceSessionId)
        : channelId ? channels.rows.find(item => item.channel?.id === channelId)
          : channels.rows.find(item => item.channel)
      const channel = row?.offline ? undefined : row?.channel
      const readKey = channel ? readCursorKey(row) : null
      const lounge = channel?.rulesVersion === 3 ? loungeSession(readKey) : null
      const [, refreshMode] = React.useReducer(n => n + 1, 0)
      const speakerRef = React.useRef(null)
      const mode = lounge?.mode ?? 'work'
      const working = mode === 'work'
      React.useLayoutEffect(() => {
        if (!lounge) return
        for (const id of ['seminar', 'chat']) {
          if (!loungePending(channel, lounge[id])) delete lounge[id].receipt
        }
      }, [channel, lounge])
      const appearance = appState.channelAppearances[channel?.id] ?? DEFAULT_APPEARANCE
      const { layout, palette, taskPosition, composerLocked } = appearance
      const focus = layout === 'focus'
      const focusTasks = focus && taskFocusChannelId === channel?.id
      const visibleTaskPosition = focusTasks ? 'full'
        : taskPosition === 'auto' ? (focus ? 'hidden' : 'composer') : taskPosition
      const sidebar = useChannelSidebar(props.ctx, channel)
      const background = useChannelBackground(channel?.id)
      const draftKey = composerDraftKey(row?.workspaceId, channel?.id, channel?.sessionId)
      const draftEntry = React.useMemo(() => composerDrafts.get(draftKey), [draftKey])
      const draftState = React.useSyncExternalStore(draftEntry.subscribe, draftEntry.getSnapshot, draftEntry.getSnapshot)
      const draft = draftState.text
      React.useEffect(() => draftEntry.flush, [draftEntry])
      const members = React.useMemo(() => channel ? activeMembers(channel) : [], [channel?.members])
      const rosterDisplay = useRosterDisplay(props.ctx, row?.workspaceId, channel, members)
      const broadcastSupported = channel?.rulesVersion === 3
      const allMembers = broadcastSupported && appState.broadcastChannels.has(channel?.id)
      const cwd = channel ? sessions.byId[channel.sessionId]?.cwd : undefined
      const picks = draftKey ? filePicks[draftKey] ?? [] : []
      const uploads = draftKey ? uploadsByChannel[draftKey] ?? [] : []
      const taskTree = React.useMemo(() => buildTaskTree(channel), [channel])
      const [activities, setActivities] = React.useState(() => new Map())
      const reportActivity = React.useCallback((noticeId, phase) => {
        setActivities(current => {
          if (!phase && !current.has(noticeId)) return current
          const next = new Map(current)
          if (phase) next.set(noticeId, phase)
          else next.delete(noticeId)
          return next
        })
      }, [])
      // Keep removed members in the color order so the remaining colors stay stable.
      const avatarIndexes = React.useMemo(() => new Map((channel?.members ?? [])
        .map((member, index) => [member.id, index])), [channel?.members])
      const timeline = React.useMemo(() => timelineOf(channel), [channel])
      const nav = React.useMemo(() => channelNavigation(channels.rows, appState.channelNav, readCounts, channel?.sessionId,
        textFor(props.ctx, 'nav.workspace')), [channels.rows, appState.channelNav, readCounts, channel?.sessionId, props.ctx])
      const incoming = readCounts.get(readKey)?.unread ?? 0
      const readBlocked = Boolean(!working || focusTasks || dialog || historyOpen || settingsView || filePickerOpen || previewFile || renameTarget
        || searchSession || quoteTarget || appState.jumpMessageId)
      const readVerified = Boolean(row && !row.error && !row.offline && !channels.loading && channels.readable?.includes(row.workspaceId))
      const markVisible = React.useCallback(() => {
        const container = messagesRef.current
        if (!channel || !container || !timelineAtEnd.current || !props.surfaceSessionId || readBlocked || document.querySelector('dialog:modal')) return
        if (!canMarkRead({
          foreground: props.surfaceSessionId === channel.sessionId && props.ctx.sidebarRight.mounted.getSnapshot() === channel.sessionId,
          visible: document.visibilityState === 'visible' && (!container.checkVisibility || container.checkVisibility({ visibilityProperty: true, opacityProperty: true })),
          focused: document.hasFocus(), blocked: readBlocked, atEnd: nearLatest(container),
        })) return
        if (setReadCursor(readKey, channel.messages, readVerified)) updateReads()
      }, [readKey, channel, props.ctx, props.surfaceSessionId, readBlocked, readVerified, updateReads])
      const recordPosition = (container, atEnd) => {
        if (timelineAtEnd.current !== atEnd) {
          timelineAtEnd.current = atEnd
          setReadingHistory(!atEnd)
        }
        if (atEnd) {
          readingPositions.delete(readKey)
          markVisible()
        } else readingPositions.set(readKey, container.scrollTop)
      }
      const returnToLatest = () => {
        scrollToLatest()
        if (messagesRef.current) recordPosition(messagesRef.current, true)
      }
      const setDraftAnswer = (taskId, value) => setQuestionAnswers(current => ({ ...current, [taskId]: value }))
      const setCancelReason = (taskId, value) => setCancelReasons(current => ({ ...current, [taskId]: value }))
      // Stable message/operation ids per answer text and per task, so one click is
      // one operation and a retry reuses the same id.
      const answerIds = React.useRef({})
      const cancelIds = React.useRef({})

      React.useEffect(() => {
        if (props.surfaceSessionId) return
        if (channel) {
          try {
            const jump = channel.id === appState.selectedChannelId ? appState.jumpMessageId : ''
            openChannelSession(props.ctx, channel, jump)
          } catch (reason) {
            setError(errorText(reason))
          }
          return
        }
        if (channels.loading) return
        const first = channels.rows.find(item => item.channel && !item.error && !workspaces.archivedSessionIds.includes(item.channel.sessionId))
        if (first) openChannel(first.id)
      }, [props.ctx, props.surfaceSessionId, channel?.sessionId, channels.loading, channels.error, channels.rows,
        appState.selectedChannelId, appState.jumpMessageId])

      React.useLayoutEffect(() => {
        const messageId = appState.jumpMessageId
        const container = messagesRef.current
        if (!working || !channel || !messageId || !container || appState.selectedChannelId !== channel.id || !props.surfaceSessionId) return
        if (focusTasks) {
          setTaskFocusChannelId(null)
          return
        }
        const target = container.querySelector('#' + CSS.escape(`gc-message-${messageId}`))
        if (target && container.contains(target)) {
          const folded = target.querySelector('details.gc-dispatch-details')
          if (folded) folded.open = true
          target.focus({ preventScroll: true })
          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          const viewport = container.getBoundingClientRect()
          const message = target.getBoundingClientRect()
          container.scrollTo({
            top: container.scrollTop + message.top - viewport.top - Math.max(12, (viewport.height - message.height) / 2),
            // A smooth scroll would still report the old bottom to a concurrent
            // resize observer, pinning the view back to latest on the next poll.
            behavior: 'instant',
          })
          recordPosition(container, nearLatest(container))
          setHighlighted(messageId)
          if (!reduceMotion) target.animate([{ opacity: .56 }, { opacity: 1 }], { duration: 470 })
          setJumpFeedback('已定位到来源消息')
        } else {
          setHighlighted('')
          setJumpFeedback('当前频道中找不到这条来源消息')
        }
        clearTimeout(highlightTimer.current)
        highlightTimer.current = setTimeout(() => { setHighlighted(''); setJumpFeedback('') }, 2200)
        appStore.update({ jumpMessageId: '' })
      }, [channel?.id, channel?.messages.length, appState.jumpMessageId, appState.selectedChannelId, props.surfaceSessionId, focusTasks, working])

      React.useEffect(() => () => clearTimeout(highlightTimer.current), [])

      React.useEffect(() => {
        setHistoryOpen(false)
        setSearchSession(null)
        setTaskJump(null)
        setRenameTarget(null)
        const pending = appStore.snapshot.pendingSettings
        if (pending && channel?.sessionId === pending.sessionId && props.surfaceSessionId === pending.sessionId) {
          setSettingsView(pending.view)
          appStore.update({ pendingSettings: null })
        } else setSettingsView(null)
        setFilePickerOpen(false)
        setPreviewFile(null)
      }, [channel?.id])

      React.useLayoutEffect(() => {
        const container = messagesRef.current
        if (!working || !container || !readKey || focusTasks) { displayedChannel.current = null; return }
        const opened = displayedChannel.current !== readKey
        displayedChannel.current = readKey
        if (appState.jumpMessageId && appState.selectedChannelId === channel.id) return
        if (opened) {
          const offset = readingPositions.get(readKey)
          if (offset !== undefined) container.scrollTo({ top: offset, behavior: 'instant' })
          timelineAtEnd.current = offset === undefined || nearLatest(container)
          setReadingHistory(!timelineAtEnd.current)
          if (timelineAtEnd.current) readingPositions.delete(readKey)
        }
        if (timelineAtEnd.current) scrollToLatest()
      }, [readKey, timeline.rows.at(-1)?.id, focusTasks, working, appState.jumpMessageId, scrollToLatest])

      React.useEffect(() => {
        const container = messagesRef.current
        if (!container || !readKey || readBlocked) return
        const frame = requestAnimationFrame(markVisible)
        window.addEventListener('focus', markVisible)
        document.addEventListener('visibilitychange', markVisible)
        const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) markVisible()
        }) : null
        observer?.observe(container)
        return () => {
          cancelAnimationFrame(frame)
          observer?.disconnect()
          window.removeEventListener('focus', markVisible)
          document.removeEventListener('visibilitychange', markVisible)
        }
      }, [markVisible, readKey, readBlocked])

      React.useLayoutEffect(() => {
        const container = messagesRef.current
        if (!container || typeof ResizeObserver !== 'function') return
        const observer = new ResizeObserver(() => {
          if (!container.clientHeight || !container.clientWidth) return
          if (timelineAtEnd.current) {
            scrollToLatest()
            markVisible()
          } else if (nearLatest(container) && !appState.jumpMessageId) recordPosition(container, true)
        })
        observer.observe(container)
        if (readingColumnRef.current) observer.observe(readingColumnRef.current)
        return () => observer.disconnect()
      }, [readKey, scrollToLatest, markVisible, appState.jumpMessageId])

      React.useEffect(() => () => {
        for (const controller of uploadControllers.current.values()) controller.abort()
        uploadControllers.current.clear()
      }, [])

      const command = async (args, prepare, attachments, targetRow = row) => {
        if (!targetRow?.channel || busyRef.current) return false
        const target = targetRow.channel
        let memberStatus
        busyRef.current = true
        setBusy(true)
        setError('')
        try {
          if (prepare) await prepare()
          const result = await runCommand(props.ctx, target.sessionId, { ...args, channelId: target.id }, attachments)
          if (args.op === 'put-member' || args.op === 'batch-options') memberStatus = result.text
          if (args.op === 'rename-channel') {
            const pending = result.text === 'title-sync-pending'
            props.ctx.contextMenus.notify(textFor(props.ctx, pending ? 'channel.pending' : 'channel.renamed', { channel: args.name }), !pending)
          }
        } catch (reason) {
          if (args.op === 'rename-channel') throw reason
          if (args.op === 'remove-channel') props.ctx.contextMenus.notify(`${target.name} · ${errorText(reason)}`)
          if (target.sessionId === props.ctx.sidebarRight.mounted.getSnapshot()) setError(errorText(reason))
          return false
        } finally {
          busyRef.current = false
          setBusy(false)
        }
        appStore.update({ refreshToken: appStore.snapshot.refreshToken + 1 })
        if (memberStatus === 'member-sync-pending' || memberStatus === 'batch-sync-error') return memberStatus
        if (args.op === 'remove-channel') {
          removeComposerDraft(props.ctx, targetRow.workspaceId, target.id, target.sessionId)
          saveChannelNav(props.ctx, changeChannelNav(appStore.snapshot.channelNav, 'remove', navKey(targetRow)))
          channelSessions.delete(target.sessionId)
          const key = readCursorKey(targetRow)
          readCursors.delete(key)
          readingPositions.delete(key)
          try { window.localStorage.removeItem(key) } catch { /* memory only */ }
          setChannelBroadcast(target.id, false)
          setChannelAppearance(target.id, DEFAULT_APPEARANCE)
          const feedback = textFor(props.ctx, 'settings.removed', { channel: target.name })
          appStore.update({ removalFeedback: feedback })
          setTimeout(() => {
            if (appStore.snapshot.removalFeedback === feedback) appStore.update({ removalFeedback: '' })
          }, 4000)
          if (target.sessionId !== channel?.sessionId) return true
          const current = props.ctx.sidebarRight.mounted.getSnapshot()
          if (current && current !== channel.sessionId || appStore.snapshot.openSequence !== appState.openSequence) return true
          setSettingsView(null)
          // Re-enter through the channel panel so navigation uses a fresh directory listing.
          const next = channels.rows.find(item => item.channel && !item.error && item.id !== channel.id
            && item.workspaceId === row.workspaceId && !workspaces.archivedSessionIds.includes(item.channel.sessionId))
          openChannel(next?.id ?? '')
          props.ctx.layout.selectPanel(PANEL)
        }
        return true
      }

      const isForeground = () => Boolean(channel && props.surfaceSessionId === channel.sessionId
        && props.ctx.sidebarRight.mounted.getSnapshot() === channel.sessionId)
      const loungeCommand = async args => {
        if (!isForeground() || lounge?.mode !== mode || busyRef.current) return false
        if (row.error && !['pause', 'end'].includes(args.action)) { setError(row.error); return false }
        if (args.action !== 'pause' && loungePending(channel, lounge[mode])) return false
        if (!await command(args)) return false
        lounge[mode].receipt = loungeReceipt(args, channel.lounges?.[mode]?.round, channel.loungeOperations)
        refreshMode()
        return true
      }
      const changeMode = async next => {
        if (!lounge || busyRef.current || !isForeground() || lounge.mode !== mode) return false
        if (mode === next) return true
        const roundId = !working && loungePauseTarget(channel, mode, lounge[mode])
        if (roundId) {
          if (!await loungeCommand({ op: 'lounge', mode, action: 'pause', roundId, id: crypto.randomUUID() })) return false
          if (!isForeground() || lounge.mode !== mode) return false
        }
        lounge.mode = next
        setError('')
        setTaskFocusChannelId(null)
        refreshMode()
        return true
      }
      // Returning via a work receipt or reminder is a mode change too. Keep
      // work jumps queued until the host acknowledges pausing this round.
      React.useEffect(() => {
        if (working || !isForeground() || busy) return
        const jump = appState.selectedChannelId === channel.id && appState.jumpMessageId
        const reminder = appState.reminderTarget?.key === readKey && appState.reminderTarget.sequence === appState.openSequence && appState.reminderTarget
        if (!jump && !reminder) return
        void changeMode('work').then(ok => {
          if (ok || !isForeground() || appStore.snapshot.openSequence !== appState.openSequence) return
          if (jump && appStore.snapshot.jumpMessageId === jump) appStore.update({ jumpMessageId: '' })
          if (reminder && appStore.snapshot.reminderTarget === reminder) appStore.update({ reminderTarget: null })
        })
      }, [working, readKey, appState.jumpMessageId, appState.reminderTarget, appState.selectedChannelId, props.surfaceSessionId, busy])
      const composer = React.useRef(null)
      const quickAction = React.useRef(null)
      const quickBindings = (member, sortProps, close) => {
        const target = { kind: 'group-member', value: { owner: navigationId, workspaceId: row.workspaceId, channelId: channel.id,
          anchor: channel.sessionId, memberId: member.id, sessionId: member.sessionId, name: member.name,
          mode, model: !member.linked && channel.rulesVersion === 3 } }
        const bindings = getTriggerProps(target, { onKeyDown: sortProps?.onKeyDown })
        return {
          onContextMenu(event) {
            if (window.getSelection()?.toString()) { event.stopPropagation(); return }
            bindings.onContextMenu(event)
            if (event.defaultPrevented) close()
          },
          onKeyDown(event) {
            bindings.onKeyDown(event)
            if (event.defaultPrevented && (event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey)) close()
          },
        }
      }
      // The host popup holds identifiers, not closures over an old member or old text.
      React.useLayoutEffect(() => {
        quickAction.current = (target, action, verified) => {
          const ctx = props.ctx
          const changed = () => ctx.contextMenus.notify(textFor(ctx, 'quick.changed'))
          const member = quickMemberTarget(channel, target, row?.workspaceId, ctx.sidebarRight.mounted.getSnapshot())
          if (!member || mode !== target.mode || busyRef.current || row.error || settingsView || historyOpen || quoteTarget || searchSession || dialog || renameTarget
            || previewFile || filePickerOpen || workspaces.archivedSessionIds.includes(target.anchor)) return changed()
          if (!verified) {
            return runCommand(ctx, target.anchor, { op: 'check-member', channelId: target.channelId,
              memberId: target.memberId, sessionId: target.sessionId, name: target.name }).then(result => {
              if (result.text !== target.sessionId) return changed()
              return quickAction.current?.(target, action, true)
            }).catch(changed)
          }
          if (action === 'chat') return ctx.uiWorkspace.openSession(member.sessionId)
          if (action === 'mention') {
            if (!working) return speakerRef.current?.choose(member.id) || changed()
            if (!composer.current?.canInsert()) return changed()
            const next = quickMentionDraft(draftEntry.getSnapshot().text, members, member, broadcastSupported, allMembers)
            if (next.error) return ctx.contextMenus.notify(textFor(ctx, 'quick.' + next.error))
            draftEntry.edit(next.text)
            setTaskFocusChannelId(null)
            requestAnimationFrame(() => {
              if (ctx.sidebarRight.mounted.getSnapshot() === target.anchor) composer.current?.focus()
            })
            return
          }
          if (action === 'model' && (member.linked || !broadcastSupported)) return changed()
          setError('')
          setSettingsView({ guide: { field: action, memberId: member.id } })
        }
        return () => { quickAction.current = null }
      })
      React.useEffect(() => props.ctx.contextMenus.register({
        id: `group-member:${navigationId}`, target: 'group-member', order: 0,
        resolve: target => target.owner !== navigationId ? [] : [
          ['mention', target.mode === 'work' ? 'quick.mention' : 'lounge.nominate'], ['chat', 'quick.chat'], ['bio', 'quick.bio'],
          ...(target.model ? [['model', 'quick.model']] : []), ['avatar', 'roster.edit'],
        ].map(([id, key]) => ({ id, label: textFor(props.ctx, key, { name: target.name }), separatorBefore: id === 'bio',
          run: () => quickAction.current?.(target, id, false) })),
      }), [props.ctx, navigationId])

      const openReplacement = member => {
        setError('')
        setSettingsView({ replacement: replacementTarget(channel, member) })
      }
      const menuTarget = item => {
        const entry = nav.entries.get(navKey(item))
        return { kind: 'group-channel', value: {
          owner: navigationId, workspaceId: item.workspaceId, id: item.id, sessionId: item.channel.sessionId, name: item.channel.name,
          pinned: entry?.group.pinned, up: entry?.index > 0, down: entry && entry.index < entry.group.items.length - 1,
        } }
      }
      const arrangeNav = (entry, action, destination) => {
        const previous = appStore.snapshot.channelNav
        if (previous !== appState.channelNav) return props.ctx.contextMenus.notify(textFor(props.ctx, 'nav.changed'))
        let next
        if (action === 'pin' || action === 'unpin') {
          next = changeChannelNav(previous, action, entry.key)
          if (action === 'unpin') next = changeChannelNav(next, 'expand', entry.row.workspaceId)
        } else {
          const neighbor = entry.group.items[entry.index + (action === 'up' ? -1 : 1)]
          next = moveChannel(previous, nav.entries, entry.key, destination ?? neighbor?.key)
        }
        if (previous === next) return
        saveChannelNav(props.ctx, next)
        requestAnimationFrame(() => {
          const sidebar = document.getElementById(navigationId)
          if (!sidebar || sidebar.hidden) return
          const target = [...sidebar.querySelectorAll('[data-nav-key]')].find(node => node.dataset.navKey === entry.key)
          target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          if (action !== 'drag') target?.querySelector('.gc-nav-entry')?.focus({ preventScroll: true })
        })
      }
      const beginQuote = (sessionId, messageId) => {
        if (busyRef.current || props.ctx.sidebarRight.mounted.getSnapshot() !== sessionId || lounge?.mode && lounge.mode !== 'work') return
        setError('')
        setQuoteTarget({ sessionId, messageId })
      }
      React.useEffect(() => props.ctx.contextMenus.register({
        id: `group-message:${navigationId}`, target: 'group-message', order: 0,
        resolve: target => target.owner !== navigationId ? [] : [{ id: 'quote', label: textFor(props.ctx, 'quote.title'),
          run: () => beginQuote(target.sessionId, target.messageId) }],
      }), [props.ctx, navigationId])
      React.useEffect(() => { setQuoteTarget(null) }, [channel?.sessionId])
      const opener = item => `${navigationId}:${item.channel.sessionId}`
      const rememberOrigin = event => { menuOrigin.current = event.currentTarget }
      const menuBindings = item => getTriggerProps(menuTarget(item), {
        onContextMenu: rememberOrigin, onKeyDown: rememberOrigin,
      }, opener(item))
      const closeRename = () => {
        setRenameTarget(null)
        const origin = menuOrigin.current
        requestAnimationFrame(() => {
          if (origin?.isConnected && document.activeElement === document.body) origin.focus({ preventScroll: true })
        })
      }
      const menuRow = target => channels.rows.find(item => item.id === target.id && item.channel?.sessionId === target.sessionId
        && (target.workspaceId === undefined || target.workspaceId === item.workspaceId) && item.channel.name === target.name && !item.offline)
      React.useLayoutEffect(() => {
        menuHandler.current = (target, action) => {
          const item = menuRow(target)
          if (!item || busyRef.current) return props.ctx.contextMenus.notify('频道状态已变化或正在处理，请稍后重新打开菜单。')
          if (['pin', 'unpin', 'up', 'down'].includes(action)) {
            const entry = nav.entries.get(navKey(item))
            if (!entry || entry.group.pinned !== target.pinned) return props.ctx.contextMenus.notify(textFor(props.ctx, 'nav.changed'))
            return arrangeNav(entry, action)
          }
          if (action === 'rename') return setRenameTarget(item.channel)
          if (action === 'disband') return requestDisband(props.ctx, item.channel, args => command(args, null, [], item))
          setError('')
          if (item.channel.sessionId === channel?.sessionId) setSettingsView(action)
          else openChannelSession(props.ctx, item.channel, '', action)
        }
      })
      React.useEffect(() => props.ctx.contextMenus.register({
        id: `group-channel:${navigationId}`, target: 'group-channel', order: 0,
        resolve: target => target.owner !== navigationId ? [] : [
          [target.pinned ? 'unpin' : 'pin', target.pinned ? 'nav.unpin' : 'nav.pin'],
          ['up', 'nav.up', !target.up], ['down', 'nav.down', !target.down],
          ['rename', 'channel.rename'], ['add-member', 'channel.add'], ['settings', 'channel.settings'], ['disband', 'settings.removeChannel'],
        ].map(([id, key, disabled]) => ({ id, label: textFor(props.ctx, key), disabled, danger: id === 'disband', separatorBefore: id === 'disband' || id === 'rename',
          run: () => menuHandler.current(target, id) })),
      }), [props.ctx, navigationId])
      const moreButton = item => {
        const label = textFor(props.ctx, 'channel.more', { channel: item.channel.name })
        return h('span', { className: 'gc-channel-more', title: label,
          onClickCapture: event => { menuOrigin.current = event.currentTarget.querySelector('button') },
        },
          props.renderFactorySlot('contextMenu.button', { target: menuTarget(item), label, size: 'row', opener: opener(item) }))
      }

      const setPicks = (channelId, update) => setFilePicks(current => ({
        ...current, [channelId]: update(current[channelId] ?? []),
      }))

      const updateUploads = (channelId, update) => setUploadsByChannel(current => ({
        ...current, [channelId]: update(current[channelId] ?? []),
      }))

      const stageUpload = async (channelId, sessionId, entry) => {
        const controller = new AbortController()
        uploadControllers.current.set(entry.id, controller)
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(120000)])
        let update
        try {
          const response = await props.ctx.fileUpload.upload(sessionId, entry.file, entry.name, signal)
          if (!response.ok) throw remoteError(response)
          update = { status: 'ok', receiptId: response.value.receiptId }
        } catch (reason) {
          update = { status: 'missing', error: errorText(reason) }
        } finally {
          uploadControllers.current.delete(entry.id)
        }
        if (controller.signal.aborted) return
        updateUploads(channelId, current => current.map(row => row.id === entry.id ? { ...row, ...update } : row))
      }

      const addUploads = files => {
        if (!channel || busyRef.current || !files.length) return
        const issue = attachmentLimit(files, uploads, picks.length)
        if (issue) {
          setError(textFor(props.ctx, issue))
          return
        }
        setError('')
        const entries = files.map(file => {
          const extension = PASTED_IMAGE_TYPE.exec(file.type)?.[1]?.toLowerCase()
          const name = file.name || (extension ? 'clipboard.' + extension : 'clipboard')
          return { id: crypto.randomUUID(), file, name, status: 'checking' }
        })
        updateUploads(draftKey, current => [...current, ...entries])
        for (const entry of entries) void stageUpload(draftKey, channel.sessionId, entry)
      }

      const attachmentDrop = useAttachmentDrop(props.ctx, draftKey, channel, !readBlocked && !busy, addUploads, busyRef)

      const removeUpload = id => {
        if (!channel || busyRef.current) return
        uploadControllers.current.get(id)?.abort()
        updateUploads(draftKey, current => current.filter(row => row.id !== id))
      }

      const pasteFiles = event => {
        const clipboard = event.clipboardData
        if (!clipboard) return
        const files = Array.from(clipboard.files)
        if (!files.length) {
          for (const item of Array.from(clipboard.items)) {
            if (item.kind !== 'file') continue
            const file = item.getAsFile()
            if (file) files.push(file)
          }
        }
        if (!files.length) return
        event.preventDefault()
        event.stopPropagation()
        addUploads(files)
      }

      const addFile = async path => {
        if (!channel) return false
        const normalized = normalizeReferencePath(path)
        if (!normalized) {
          setError(textFor(props.ctx, 'file.unavailable', { error: '工作区相对路径无效' }))
          return false
        }
        if (picks.some(file => file.path === normalized)) return true
        if (picks.length + uploads.length >= 24) {
          setError(textFor(props.ctx, 'file.max'))
          return false
        }
        const sessionId = channel.sessionId
        setError('')
        setPicks(draftKey, current => current.length >= 24 || current.some(file => file.path === normalized)
          ? current : [...current, { path: normalized, status: 'checking' }])
        const checked = await referenceStatus(props.ctx, sessionId, normalized)
        setPicks(draftKey, current => current.map(file => file.path === normalized
          ? { ...file, status: checked.status, error: checked.error ?? '' }
          : file))
        if (checked.status !== 'ok') setError(textFor(props.ctx, 'file.missing'))
        return true
      }

      const removeFile = path => {
        if (!channel) return
        setPicks(draftKey, current => current.filter(file => file.path !== path))
      }

      const openFile = async path => {
        if (!channel) return { ok: false, error: textFor(props.ctx, 'file.noSession') }
        const checked = await referenceStatus(props.ctx, channel.sessionId, path)
        if (checked.status !== 'ok') {
          setPicks(draftKey, current => current.map(file => file.path === path
            ? { ...file, status: 'missing', error: checked.error ?? '' }
            : file))
          return { ok: false, error: textFor(props.ctx, 'file.missing') }
        }
        try {
          if (sidebar.open('file', path)) {
            setHistoryOpen(false)
            return { ok: true }
          }
        } catch {
          // The local preview remains available if the host declines a file type.
        }
        setPreviewFile({ channelId: channel.id, path, cwd })
        return { ok: true }
      }

      const hasRecipient = Boolean(channel && members.length && (channel.leaderId || previewDelivery(draft, members, channel.leaderId, broadcastSupported, allMembers).recipients.length))
      const send = async () => {
        if (!channel || busyRef.current || !hasRecipient) return
        const text = draft.trim()
        if (!text && !picks.length && !uploads.length) return
        if (uploads.some(file => file.status !== 'ok')) {
          setError(textFor(props.ctx, 'file.uploadPending'))
          return
        }
        if (picks.some(file => file.status === 'checking')) {
          setError(textFor(props.ctx, 'file.validating'))
          return
        }
        const files = picks.map(file => file.path)
        const attachments = uploads.map(upload => ({ type: 'file', receiptId: upload.receiptId }))
        const signature = JSON.stringify({ text, files, attachments, allMembers })
        const prior = sendIds.current[channel.id]
        const id = prior && prior.signature === signature ? prior.id : crypto.randomUUID()
        sendIds.current[channel.id] = { id, signature }
        if (await command({
          op: 'post', id, text, targets: [], ...(files.length ? { files } : {}),
          ...(allMembers ? { allMembers: true } : {}),
        }, async () => {
          // Check again while the composer is locked in case a file has moved or disappeared.
          const checks = await Promise.all(files.map(async path =>
            [path, await referenceStatus(props.ctx, channel.sessionId, path)]))
          const missing = new Map(checks.filter(([, result]) => result.status !== 'ok'))
          if (!missing.size) return
          setPicks(draftKey, current => current.map(file =>
            missing.has(file.path) ? { ...file, ...missing.get(file.path) } : file))
          throw new Error(textFor(props.ctx, 'file.invalidSend'))
        }, attachments)) {
          if (sendIds.current[channel.id]?.id === id) delete sendIds.current[channel.id]
          draftEntry.delivered(draftState.revision)
          setPicks(draftKey, () => [])
          updateUploads(draftKey, () => [])
          setFilePickerOpen(false)
        }
      }
      const filesReady = picks.length > 0 && picks.every(file => file.status === 'ok')
      const sendBlockedByFile = picks.some(file => file.status !== 'ok')
      const uploadsPending = uploads.some(upload => upload.status !== 'ok')
      const canSend = hasRecipient && !busy && !sendBlockedByFile && !uploadsPending && Boolean(draft.trim() || filesReady || uploads.length)

      const openTreeTask = id => {
        const [root] = taskTree.path(id)
        if (!root) return
        const archived = !taskTree.active.has(root)
        if (focus && !archived) setTaskFocusChannelId(channel.id)
        setHistoryOpen(archived)
        setTaskJump({ id, archived })
      }

      const returnToSource = (channelId, messageId) => {
        if (channelId === channel?.id) {
          appStore.update({ selectedChannelId: channelId, jumpMessageId: messageId })
          return
        }
        const target = channels.rows.find(item => item.channel?.id === channelId)?.channel
        if (target) openChannelSession(props.ctx, target, messageId)
      }

      const goToReminder = item => {
        const target = taskTree.byId.get(item.taskId)
        if (!target || (item.kind === 'reply' ? target.status !== 'waiting' : target.status !== 'done')) {
          setError(textFor(props.ctx, 'reminder.stale')); return
        }
        openTreeTask(item.taskId)
      }
      React.useEffect(() => {
        const item = appState.reminderTarget
        if (!working || !item || !channel || item.key !== readKey || props.surfaceSessionId !== item.sessionId) return
        appStore.update({ reminderTarget: null })
        if (item.sequence === appState.openSequence) goToReminder(item)
      }, [appState.reminderTarget, readKey, props.surfaceSessionId, working])
      const openReminder = item => {
        if (busyRef.current) return false
        if (!item.memberSession && item.key === readKey) {
          if (working) return goToReminder(item)
          appStore.update({ reminderTarget: { ...item, sequence: appStore.snapshot.openSequence } })
          return true
        }
        return visitChannelReminder(props.ctx, channels.rows, item)
      }

      const enterCreatedChannel = (id, sessionId) => {
        setDialog(false)
        openChannelSession(props.ctx, { id, sessionId })
      }

      if (!channel) {
        const unavailable = channels.error || channels.rows.some(item => item.error)
        return h('div', { className: 'gc-wrap' },
          h('main', { className: !props.surfaceSessionId && unavailable ? 'gc-main gc-list-error' : 'gc-main' },
            props.surfaceSessionId ? h(MissingChannel, {
              key: props.surfaceSessionId, sessionId: props.surfaceSessionId, ctx: props.ctx, channels, sessions, workspaces,
              onCreate: () => setDialog(true),
            }) : h('div', { className: 'gc-empty' },
              h('span', { className: 'gc-channel-mark', 'aria-hidden': true }, '#'),
              h('h2', { className: 'gc-title' }, '频道'),
              appState.removalFeedback ? h('p', { className: 'gc-jump-feedback', role: 'status' }, appState.removalFeedback) : null,
              h('p', { className: 'gc-small' },
                channels.loading ? '正在读取频道…' : unavailable ? '频道列表暂时不可用。' : '当前工作区还没有频道。'),
              h('button', { className: 'gc-button gc-primary', type: 'button', onClick: () => setDialog(true) }, '新建小组'),
              !channels.loading && unavailable ? h(Diagnostics, { ctx: props.ctx, listFailure: true }) : null,
            ),
            !props.surfaceSessionId && channels.error ? h('p', { className: 'gc-error' }, channels.error) : null,
            !props.surfaceSessionId && channels.rows.filter(item => item.error).map(item => h('p', { className: 'gc-error', key: `${item.workspaceId}-${item.id}` }, item.error)),
            dialog ? h(NewGroupDialog, { ...props, ctx: props.ctx, onClose: () => setDialog(false), onCreated: enterCreatedChannel }) : null,
          ),
        )
      }

      const membersById = new Map(members.map(member => [member.id, member]))
      const settingsLabel = '设置与成员'
      const { navigationCollapsed } = appState
      const navigationLabel = textFor(props.ctx, navigationCollapsed ? 'navigation.expand' : 'navigation.collapse')
      const openSidebar = (kind, url) => {
        try {
          if (!sidebar.open(kind, url)) setError('频道侧栏暂不可用')
        } catch (reason) {
          setError(errorText(reason))
        }
      }

      const taskArea = h('div', { key: 'tasks', className: 'gc-task-area', hidden: visibleTaskPosition === 'hidden' },
        h(TaskDock, {
          ctx: props.ctx, channel, tree: taskTree, taskJump, cwd, onOpenFile: openFile, busy, run: command, activities,
          answers: questionAnswers, setDraftAnswer, cancelReasons, setCancelReason, answerIds, cancelIds,
          onJump: messageId => returnToSource(channel.id, messageId), onOpenTask: openTreeTask,
          onOpenHistory: results => { setTaskJump(null); setHistoryOpen(results ? 'results' : true) },
        }),
      )

      return h(RosterDisplay.Provider, { value: { ...rosterDisplay, quickBindings, composer } }, h('div', {
        className: 'gc-wrap', 'data-appearance': layout, 'data-palette': palette,
        'data-focus-view': focus ? focusTasks ? 'tasks' : 'messages' : undefined,
        'data-task-position': visibleTaskPosition,
      },
        (channel.tasks ?? []).map(task => {
          const member = membersById.get(task.memberId)
          const noticeId = task.status === 'delivering' ? task.noticeId
            : task.status === 'paused' && sessions.byId[member?.sessionId]?.running ? task.manualPause?.noticeId : null
          return member && noticeId ? h(TaskActivityFollow, {
            key: noticeId, ctx: props.ctx, member, noticeId, reportActivity,
            receiptTurn: task.receipts?.find(item => item.noticeId === noticeId)?.turn,
          }) : null
        }),
        h('div', { className: 'gc-shell-narrow' },
          h('aside', { id: navigationId, className: 'gc-sidebar', hidden: navigationCollapsed, 'aria-label': '频道与成员' },
            h('div', { className: 'gc-sidebar-top' },
              h('h2', { className: 'gc-title' }, '频道'),
              h('button', {
                className: 'gc-button', type: 'button', title: '新建小组',
                onClick: () => setDialog(true),
              }, '＋ 新建小组'),
            ),
            h(ChannelNavigation, { ctx: props.ctx, nav, menuBindings, moreButton, arrangeNav, busy }),
            h('h3', { className: 'gc-subtitle gc-sidebar-label' }, '本频道成员', h('span', { className: 'gc-small' }, members.length)),
            h('div', { className: 'gc-roster', 'aria-label': '本频道成员' },
              !navigationCollapsed && rosterDisplay.ordered.map((member, index) => {
                const running = (channel.tasks ?? []).filter(task => task.status === 'delivering' && task.memberId === member.id).length
                const labels = [member.id === channel.leaderId && '组长', member.ready === false && '准备中', running > 0 && `${running} 项任务`].filter(Boolean)
                return h(MemberMenu, {
                  sortProps: rosterDisplay.bindings(member, index),
                  key: member.id, ctx: props.ctx, channel, member, avatarIndex: avatarIndexes.get(member.id), labels, busy, error, run: command, onReplace: openReplacement,
                })
              }),
            ),
            h('button', {
              type: 'button', className: 'gc-button gc-add-member', disabled: busy, 'aria-haspopup': 'dialog',
              onClick: () => setSettingsView('add-member'),
            }, h('span', { 'aria-hidden': true }, '＋ '), '添加成员'),
          ),
          h('main', { className: 'gc-main', 'data-gc-reading': '', ...attachmentDrop.bindings },
            attachmentDrop.show && h('div', { className: 'gc-file-drop', role: 'status' },
              h('strong', null, textFor(props.ctx, 'file.release', { channel: channel.name })),
              h('span', null, textFor(props.ctx, 'file.dropHint'))),
            h('header', { className: 'gc-header' },
              h('div', { className: 'gc-identity' },
                h('button', {
                  type: 'button', className: 'gc-button gc-navigation-toggle',
                  title: navigationLabel, 'aria-label': navigationLabel,
                  'aria-expanded': !navigationCollapsed, 'aria-controls': navigationId,
                  onClick: toggleChannelNavigation,
                }, h('span', { className: 'gc-navigation-icon', 'aria-hidden': true })),
                h('span', { className: 'gc-channel-mark', 'aria-hidden': true }, '#'),
                h('div', { className: 'gc-header-main', ...menuBindings(row) },
                  h('h2', { className: 'gc-title gc-channel-title', title: channel.name }, channel.name),
                  h('div', { className: 'gc-channel-description', title: channel.instructions || undefined },
                    channel.instructions || row.workspaceName),
                ),
                navigationCollapsed ? moreButton(row) : null,
              ),
              // rc.3:成员状态常驻区放进顶栏行中间格(用户红框位);不再在分隔线下另留一条。
              h(ChannelActivity, {
                key: channel.id, ctx: props.ctx, channel, activities, members: rosterDisplay.ordered, avatarIndexes, busy, error, run: command, onReplace: openReplacement,
                collapsed: appearance.activityCollapsed,
                onToggle: () => setChannelAppearance(channel.id, { activityCollapsed: !appearance.activityCollapsed }),
              }),
              h('div', { className: 'gc-header-actions' },
                h('div', { className: 'gc-channel-routing' },
                  working && h('label', { className: 'gc-header-field' }, '需求处理', h('select', {
                    className: 'gc-select', value: channel.mode, disabled: busy, 'aria-label': '需求处理',
                    onChange: event => { void command({
                      op: 'settings', mode: event.target.value,
                    }) },
                  }, h('option', { value: 'ask' }, '询问我'), h('option', { value: 'auto' }, '自动'))),
                  h('label', { className: 'gc-header-field' }, '组长', h('select', {
                    className: 'gc-select', value: channel.leaderId || '', disabled: busy || !members.length, 'aria-label': '组长',
                    onChange: event => { void command({
                      op: 'settings', leaderId: event.target.value,
                    }) },
                  }, !channel.leaderId && h('option', { value: '', disabled: true }, textFor(props.ctx, 'source.chooseLead')),
                  members.filter(member => member.ready).map(member => h('option', {
                    key: member.id, value: member.id,
                  }, member.name)))),
                ),
                h('div', { className: 'gc-channel-tools', role: 'group', 'aria-label': '频道工具' },
                  working && h('button', { type: 'button', className: 'gc-button gc-search-trigger', 'aria-haspopup': 'dialog',
                    title: textFor(props.ctx, 'search.title'), 'aria-label': textFor(props.ctx, 'search.title'),
                    onClick: () => setSearchSession(channel.sessionId),
                  }, h('svg', { viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
                    strokeLinecap: 'round', 'aria-hidden': true }, h('circle', { cx: 8.25, cy: 8.25, r: 5.75 }), h('path', { d: 'M12.5 12.5L18 18' }))),
                  h('button', { type: 'button', className: 'gc-button', 'aria-haspopup': 'dialog', onClick: () => setSettingsView('overview') }, textFor(props.ctx, 'overview.title')),
                  h('button', { type: 'button', className: 'gc-button', disabled: busy, onClick: () => setSettingsView('settings') }, settingsLabel),
                  sidebar.available ? h('button', { type: 'button', className: 'gc-button gc-sidebar-toggle',
                    title: textFor(props.ctx, 'sidebar.toggle'), 'aria-label': textFor(props.ctx, 'sidebar.toggle'),
                    onClick: () => openSidebar('toggle'),
                  }, textFor(props.ctx, 'sidebar.label')) : null,
                ),
              ),
            ),
            lounge && h(LoungeModes, { ctx: props.ctx, channel, mode, busy, change: changeMode }),
            h(MemberVacancies, { ctx: props.ctx, channel, run: command, busy, open: openReplacement }),
            h(TaskReminders, { ctx: props.ctx, rows: channels.rows, statuses: reminderStatuses,
              archived: workspaces.archivedSessionIds, busy, onOpen: openReminder }),
            channels.error ? h('p', { className: 'gc-error' }, channels.error) : null,
            row.error ? h('p', { className: 'gc-error' }, row.error) : null,
            appState.removalFeedback ? h('p', { className: 'gc-jump-feedback', role: 'status' }, appState.removalFeedback) : null,
            jumpFeedback ? h('p', { className: 'gc-jump-feedback', role: 'status' }, jumpFeedback) : null,
            working && focus ? h('div', { className: 'gc-focus-tabs', role: 'group', 'aria-label': textFor(props.ctx, 'focus.label') },
              h('button', { type: 'button', className: 'gc-button', 'aria-pressed': !focusTasks,
                onClick: () => setTaskFocusChannelId(null),
              }, textFor(props.ctx, 'focus.messages')),
              h('button', { type: 'button', className: 'gc-button', 'aria-pressed': focusTasks,
                onClick: () => setTaskFocusChannelId(channel.id),
              }, textFor(props.ctx, 'focus.tasks'), ' ', h('span', { className: 'gc-badge' }, taskTree.activeRoots.length)),
            ) : null,
            !working && h(LoungePanel, { key: readKey + mode, ctx: props.ctx, channel, mode, input: lounge[mode],
              archived: workspaces.archivedSessionIds, busy, error, clearError: () => setError(''), run: loungeCommand,
              speakerRef, avatarIndexes, onOpen: sidebar.available && sidebar.browser ? url => openSidebar('browser', url) : null,
              viewTask: async id => { if (await changeMode('work')) returnToSource(channel.id, id) },
            }),
            h('div', { className: 'gc-workspace', hidden: !working },
              visibleTaskPosition !== 'composer' ? taskArea : null,
              h('div', { className: 'gc-message-area', hidden: focusTasks, 'data-background': background.url ? '' : undefined },
                background.url ? h('img', {
                  className: 'gc-channel-background', src: background.url, alt: '', 'aria-hidden': true, draggable: false,
                }) : null,
                h('section', {
                  id: 'gc-channel-messages', className: 'gc-messages', ref: messagesRef, 'aria-label': '频道消息',
                  onClickCapture: event => {
                    const summary = event.target.closest('details.gc-long-message > summary')
                    if (!summary || summary.parentElement.open) return
                    const container = event.currentTarget
                    // Disengage the bottom pin before the native details toggle
                    // resizes the reading column. Keep the start of the text in view.
                    recordPosition(container, false)
                    requestAnimationFrame(() => {
                      if (messagesRef.current !== container || !summary.isConnected || props.ctx.sidebarRight.mounted.getSnapshot() !== channel.sessionId) return
                      recordPosition(container, nearLatest(container))
                    })
                  },
                  onScroll: ({ currentTarget }) => {
                    const { clientHeight, clientWidth, scrollHeight, scrollTop } = currentTarget
                    if (!clientHeight || !clientWidth) {
                      pinnedTimelineSize.current = null
                      // A collapsed pane can expand again within one frame, so the
                      // resize observer may never see its intermediate size.
                      if (timelineAtEnd.current) requestAnimationFrame(() => {
                        if (timelineAtEnd.current) scrollToLatest()
                      })
                      return
                    }
                    const pinned = pinnedTimelineSize.current
                    // Layout can emit a scroll before the resize observer runs.
                    if (timelineAtEnd.current && pinned && scrollTop >= pinned.top - 1
                      && (pinned.height !== clientHeight || pinned.content !== scrollHeight)) {
                      scrollToLatest()
                      markVisible()
                      return
                    }
                    if (timeline.rows.length && !focusTasks) recordPosition(currentTarget, nearLatest(currentTarget))
                  },
                },
                  h('div', { className: 'gc-reading-column', ref: readingColumnRef },
                    timeline.rows.map(item => {
                      const assignment = item.kind === 'assignment'
                      const roots = timeline.rootsBySource.get(item.id)
                      // Legacy assignment messages attribute the sender's receipt to taskId.
                      const receiver = assignment && !item.planned ? timeline.childBySource.get(item.id) : null
                      const linkedTask = receiver ?? taskTree.byId.get(item.taskId) ?? roots?.[0] ?? (channel.tasks ?? []).find(task =>
                        task.resultId === item.id || task.questionId === item.id || task.sourceId === item.id || task.requestId === item.id)
                      const routeLabel = dispatchLabel(channel, item, roots)
                      const author = item.transferFromTaskId ? '任务移交' : item.author?.name || '成员'
                      const mine = item.author?.kind === 'user'
                      const authorMember = item.author?.kind === 'member' ? membersById.get(item.author.id) : undefined
                      const avatarIndex = avatarIndexes.get(item.author?.id)
                      const when = timeLabel(item.at)
                      const badge = item.kind === 'thread' ? textFor(props.ctx, 'follow.threadLabel') : item.kind === 'result' ? '公开结果'
                        : assignment ? routeLabel
                          : item.kind === 'question' ? item.closedByDeletion ? textFor(props.ctx, 'source.closedQuestion') : item.closedByTransfer ? '提问已因移交关闭' : '向你提问'
                            : item.kind === 'answer' ? '你的答复' : ''
                      const body = item.text ? h(ChannelMessageText, { ctx: props.ctx, text: item.text, assignment,
                        onOpen: sidebar.available && sidebar.browser ? url => openSidebar('browser', url) : null }) : null
                      const quoteTrigger = getTriggerProps({ kind: 'group-message', value: {
                        owner: navigationId, sessionId: channel.sessionId, messageId: item.id,
                      } }, { tabIndex: -1 })
                      return h('article', {
                        className: 'gc-message' + (mine && !assignment ? ' gc-mine' : ''),
                        onContextMenu: e => {
                          if (e.target.closest('a,button,input,textarea,select,summary,[popover]') || window.getSelection()?.toString()) return
                          quoteTrigger.onContextMenu(e)
                        },
                        onKeyDown: e => { if (e.target === e.currentTarget) quoteTrigger.onKeyDown(e) },
                        'data-kind': item.kind,
                        'data-question-closed': item.closedByTransfer || item.closedByDeletion || undefined,
                        'data-highlighted': highlighted === item.id || undefined,
                        id: `gc-message-${item.id}`, tabIndex: -1, key: item.id,
                      },
                        h('header', { className: 'gc-message-meta' },
                          (!focus && mine) || item.transferFromTaskId ? null : authorMember ? h(MemberMenu, {
                            ctx: props.ctx, channel, member: authorMember, avatarIndex, messageAuthor: author, busy, error, run: command, onReplace: openReplacement,
                          }) : h('span', { className: 'gc-message-avatar' }, h(MemberAvatar, { memberId: item.author?.kind === 'member' ? item.author.id : undefined, name: author, index: avatarIndex })),
                          h('span', { className: 'gc-author' }, author),
                          badge ? h('span', { className: 'gc-badge' }, badge) : null,
                          when ? h('span', { className: 'gc-message-time' }, when) : null,
                        ),
                        item.quote ? h('button', { type: 'button', className: 'gc-link gc-quote-source',
                          title: textFor(props.ctx, 'quote.source'), onClick: () => returnToSource(channel.id, item.quote.id),
                        }, '↳ ', h('strong', null, item.quote.author), ' · ', item.quote.text || textFor(props.ctx, 'quote.files'), item.quote.truncated ? '…' : '') : null,
                        body,
                        !assignment && routeLabel ? h('span', { className: 'gc-badge gc-dispatch-target' }, routeLabel) : null,
                        item.files?.length ? h(MessageFiles, {
                          ctx: props.ctx, files: item.files, cwd, sessionId: channel.sessionId, channelId: channel.id, onOpen: openFile,
                        }) : null,
                        h('div', { className: 'gc-message-links' },
                          h('button', { type: 'button', className: 'gc-link gc-small', disabled: busy, 'aria-haspopup': 'dialog',
                            onClick: () => beginQuote(channel.sessionId, item.id) }, textFor(props.ctx, 'quote.title')),
                          item.text ? h(MessageCopy, { ctx: props.ctx, label: 'copyText', value: item.text, plain: true }) : null,
                          item.text ? h(MessageCopy, { ctx: props.ctx, label: 'copyRaw', value: item.text }) : null,
                          linkedTask ? h('span', {
                            className: 'gc-badge gc-task-status', 'data-status': linkedTask.status,
                            title: `任务 ${linkedTask.id.slice(0, 8)} · 交办人 ${linkedTask.assignedBy?.name || '成员'}`,
                          }, statusLabel(linkedTask.status)) : null,
                          linkedTask ? h('button', {
                            type: 'button', className: 'gc-link gc-small', onClick: () => openTreeTask(linkedTask.id),
                          }, '查看任务') : null,
                          linkedTask?.requestId && linkedTask.requestId !== item.id && (!assignment || linkedTask.requestId !== item.replyTo) ? h('button', {
                            type: 'button', className: 'gc-link gc-small',
                            onClick: () => returnToSource(channel.id, linkedTask.requestId),
                          }, '查看原需求') : null,
                          item.replyTo ? h('button', {
                            type: 'button', className: 'gc-link gc-small',
                            onClick: () => returnToSource(channel.id, item.replyTo),
                          }, assignment ? (item.replyTo === linkedTask?.requestId ? '查看原需求' : '查看交办来源') : '↳ 查看回复来源') : null,
                        ),
                      )
                    }),
                    timeline.rows.length === 0 ? h(ChannelStart, { ctx: props.ctx, channel, busy,
                      onConfigure: guide => { setError(''); setSettingsView({ guide }) },
                    }) : null,
                  ),
                ),
                h(ChannelWidthHandles, { messagesRef, readingColumnRef }),
                readingHistory && timeline.rows.length > 0 && !focusTasks ? h('button', {
                  type: 'button', className: 'gc-button gc-latest', 'data-unread': incoming || undefined,
                  onClick: returnToLatest,
                }, h('span', { role: 'status' }, textFor(props.ctx, incoming ? 'read.new' : 'read.latest', { count: incoming }))) : null,
              ),
              visibleTaskPosition === 'composer' ? taskArea : null,
              h('footer', { className: 'gc-footer', hidden: focusTasks },
                h('div', { className: 'gc-composer', 'data-broadcast': allMembers || undefined, onPaste: pasteFiles },
                  allMembers ? h('div', { className: 'gc-broadcast-notice' },
                    h('div', { className: 'gc-broadcast-notice-text', role: 'status' },
                      h('strong', null, textFor(props.ctx, 'broadcast.enabled')),
                      ' · ' + textFor(props.ctx, 'broadcast.scope', { count: members.length }),
                    ),
                    h('button', {
                      type: 'button', className: 'gc-button', disabled: busy,
                      onClick: () => setChannelBroadcast(channel.id, false),
                    }, textFor(props.ctx, 'broadcast.turnOff')),
                  ) : null,
                  h(UploadChips, { ctx: props.ctx, uploads, onRemove: removeUpload, busy }),
                  h(SelectedFileChips, {
                    ctx: props.ctx, cwd, files: picks,
                    onRemove: removeFile, onOpen: openFile,
                  }),
                  h(ChannelMentionInput, {
                    key: channel.id, draft, members, broadcastSupported, composerLocked, busy,
                    onDraftChange: draftEntry.edit, onSend: send,
                    fileControls: h('div', { className: 'gc-file-tools' },
                      h('input', { ref: uploadInput, type: 'file', multiple: true, hidden: true,
                        'aria-label': textFor(props.ctx, 'file.upload'), onChange: event => {
                          addUploads(Array.from(event.target.files ?? []))
                          event.target.value = ''
                        },
                      }),
                      h('button', { type: 'button', className: 'gc-button gc-file-button', disabled: busy,
                        title: textFor(props.ctx, 'file.drag'),
                        onClick: () => uploadInput.current?.click(),
                      }, textFor(props.ctx, 'file.upload')),
                      h('button', {
                        type: 'button', className: 'gc-button gc-file-button', disabled: busy,
                        title: '选择工作区文件作为引用，不写入成员点名文本',
                        onClick: () => setFilePickerOpen(true),
                      }, `＋ ${textFor(props.ctx, 'file.reference')}${picks.length ? ` · ${picks.length}` : ''}`),
                    ),
                    sendControls: h('div', { className: 'gc-send-tools' },
                      broadcastSupported ? h('label', { className: 'gc-small gc-broadcast',
                        title: '开启后，本频道的后续消息都投递给全体成员，直到关闭' },
                        h('input', { type: 'checkbox', role: 'switch', checked: allMembers, disabled: busy,
                          onChange: event => setChannelBroadcast(channel.id, event.target.checked) }),
                        '全员投递',
                      ) : null,
                      h('button', {
                        type: 'button', className: 'gc-button gc-primary', disabled: !canSend,
                        title: uploadsPending ? textFor(props.ctx, 'file.uploadPending')
                          : sendBlockedByFile ? textFor(props.ctx, 'file.invalidSend') : undefined,
                        onClick: () => { void send() },
                      }, busy ? '处理中…' : '发送'),
                    ),
                  }),
                  h(DeliveryHint, { ctx: props.ctx, draft, members, leaderId: channel.leaderId, continuous: broadcastSupported, allMembers }),
                ),
                draftState.error && draftState.error !== 'unavailable' ? h('div', { className: 'gc-error gc-small', role: 'status' },
                  textFor(props.ctx, 'composer.' + draftState.error)) : null,
                error ? h('p', { className: 'gc-error', role: 'alert' }, error) : null,
              ),
            ),
            searchSession === channel.sessionId ? h(ChannelSearch, {
              ctx: props.ctx, channel, rows: timeline.rows, onClose: () => setSearchSession(null),
              onJump: messageId => returnToSource(channel.id, messageId),
            }) : null,
            quoteTarget?.sessionId === channel.sessionId ? h(QuoteDialog, {
              key: quoteTarget.messageId, ctx: props.ctx, channel, source: timeline.rows.find(item => item.id === quoteTarget.messageId),
              busy, error, allMembers, run: command, onClose: () => { setQuoteTarget(null); setError('') },
            }) : null,
            historyOpen ? h(TaskHistoryModal, {
              results: historyOpen === 'results', setResults: show => { setTaskJump(null); setHistoryOpen(show ? 'results' : true) },
              ctx: props.ctx, channel, tree: taskTree, taskJump, cwd, onOpenFile: openFile, busy, error, run: command,
              answers: questionAnswers, setDraftAnswer, cancelReasons, setCancelReason, answerIds, cancelIds,
              onJump: messageId => returnToSource(channel.id, messageId), onOpenTask: openTreeTask,
              onClose: () => { setTaskJump(null); setHistoryOpen(false) },
            }) : null,
            renameTarget ? h(RenameChannelDialog, {
              ctx: props.ctx, target: renameTarget, busy, onClose: closeRename,
              onSave: name => {
                const item = menuRow(renameTarget)
                if (!item) throw new Error('频道已改变，请重新打开菜单。')
                return command({ op: 'rename-channel', name, previousName: renameTarget.name }, null, [], item)
              },
            }) : null,
            settingsView === 'overview' ? h(MemberOverview, {
              key: channel.sessionId, ctx: props.ctx, channel, members: rosterDisplay.ordered, avatarIndexes, busy,
              onClose: () => setSettingsView(null), onConfigure: guide => { setError(''); setSettingsView({ guide }) },
            }) : settingsView ? h(ChannelSettingsDialog, {
              key: channel.id + ':' + (settingsView.replacement?.id ?? settingsView.guide?.field ?? settingsView),
              guide: settingsView.guide,
              replace: settingsView.replacement, clearError: () => setError(''),
              ctx: props.ctx, channel, workspaceId: row.workspaceId, sessions, workspaces, channels, activities, avatarIndexes, busy, error, run: command,
              appearance, onChangeAppearance: next => setChannelAppearance(channel.id, next), background, draftEntry,
              addOnly: settingsView === 'add-member', onClose: () => setSettingsView(null),
            }) : null,
            filePickerOpen ? h(FileReferencePicker, {
              ctx: props.ctx, channel, cwd, selected: picks,
              onAdd: addFile, onClose: () => setFilePickerOpen(false),
            }) : null,
            previewFile?.channelId === channel.id ? h(FilePreviewModal, {
              ctx: props.ctx, channel, path: previewFile.path, cwd: previewFile.cwd,
              onClose: () => setPreviewFile(null),
            }) : null,
          ),
        ),
        dialog ? h(NewGroupDialog, { ...props, ctx: props.ctx, onClose: () => setDialog(false), onCreated: enterCreatedChannel }) : null,
      ))
    }

    const CHANNEL_WIDTH_STORAGE = 'dsh.group-channel.contentWidth'

    function ChannelWidthHandles({ messagesRef, readingColumnRef }) {
      const preference = React.useRef(null)
      const drag = React.useRef(null)
      const [range, setRange] = React.useState({ min: 640, max: 640, width: 640 })

      const main = () => messagesRef.current?.closest('[data-gc-reading]')
      const messageArea = () => messagesRef.current?.parentElement
      const limits = area => {
        const edge = Number.parseFloat(getComputedStyle(area).getPropertyValue('--gc-reading-edge'))
        return { min: 640, max: Math.max(640, area.clientWidth - 2 * edge) }
      }
      const bounded = (width, bounds) => Math.round(Math.max(bounds.min, Math.min(width, bounds.max)))
      const show = (container, width) => {
        if (width === null) container.style.removeProperty('--gc-user-width')
        else container.style.setProperty('--gc-user-width', width + 'px')
      }
      const commit = (container, width) => {
        preference.current = width
        show(container, width)
        try {
          if (width === null) window.localStorage.removeItem(CHANNEL_WIDTH_STORAGE)
          else window.localStorage.setItem(CHANNEL_WIDTH_STORAGE, String(width))
        } catch {
          // A profile with storage disabled can still resize the current view.
        }
      }

      React.useLayoutEffect(() => {
        const container = main()
        const column = readingColumnRef.current
        const area = messageArea()
        if (!container || !column || !area) return
        try {
          const width = Number(window.localStorage.getItem(CHANNEL_WIDTH_STORAGE))
          if (Number.isFinite(width) && width > 0) preference.current = Math.max(640, width)
        } catch {
          // The default responsive width also works without local storage.
        }
        show(container, preference.current)
        const measure = () => {
          const next = { ...limits(area), width: column.offsetWidth }
          setRange(current => current.width === next.width && current.max === next.max ? current : next)
        }
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(area)
        observer.observe(column)
        return () => observer.disconnect()
      }, [messagesRef, readingColumnRef])

      return ['left', 'right'].map(side => {
        const direction = side === 'left' ? -1 : 1
        const dragWidth = (gesture, x) => bounded(gesture.width + direction * 2 * (x - gesture.x), gesture.bounds)
        return h('div', {
          key: side, className: 'gc-width-handle', 'data-side': side,
          role: 'separator', tabIndex: 0, 'aria-orientation': 'vertical', 'aria-controls': 'gc-channel-messages',
          'aria-label': side === 'left' ? '左侧消息宽度拖柄' : '右侧消息宽度拖柄',
          'aria-valuemin': range.min, 'aria-valuemax': range.max, 'aria-valuenow': bounded(range.width, range),
          title: '拖动调整消息宽度，双击恢复默认',
          onPointerDown: event => {
            const container = main()
            const column = readingColumnRef.current
            const area = messageArea()
            if (!container || !column || !area || event.button !== 0 || drag.current) return
            event.preventDefault()
            const handle = event.currentTarget
            handle.setPointerCapture(event.pointerId)
            handle.dataset.dragging = ''
            drag.current = { id: event.pointerId, x: event.clientX, width: column.offsetWidth, bounds: limits(area), container }
          },
          onPointerMove: event => {
            const gesture = drag.current
            if (gesture?.id !== event.pointerId) return
            show(gesture.container, dragWidth(gesture, event.clientX))
          },
          onPointerUp: event => {
            const gesture = drag.current
            if (gesture?.id !== event.pointerId) return
            drag.current = null
            delete event.currentTarget.dataset.dragging
            if (event.clientX === gesture.x) show(gesture.container, preference.current)
            else commit(gesture.container, dragWidth(gesture, event.clientX))
          },
          onLostPointerCapture: event => {
            const gesture = drag.current
            if (gesture?.id !== event.pointerId) return
            drag.current = null
            delete event.currentTarget.dataset.dragging
            show(gesture.container, preference.current)
          },
          onDoubleClick: () => {
            const container = main()
            if (container) commit(container, null)
          },
          onKeyDown: event => {
            const container = main()
            const area = messageArea()
            if (!container || !area || drag.current) return
            const bounds = limits(area)
            const width = readingColumnRef.current.offsetWidth
            const step = event.shiftKey ? 96 : 24
            const next = {
              ArrowLeft: width - direction * step, ArrowRight: width + direction * step,
              Home: bounds.min, End: bounds.max, Enter: null,
            }
            if (!Object.hasOwn(next, event.key)) return
            event.preventDefault()
            commit(container, next[event.key] === null ? null : bounded(next[event.key], bounds))
          },
        })
      })
    }

    function ChannelRoot() { return null }

    return {
      inject: ['slots', 'sessions', 'uiSession.sessionStatus', 'workspaces', 'remote', 'remote.agentPresets', 'remote.models', 'remote.session', 'remote.commands', 'remote.workspaceFiles', 'remote.fileReferences', 'remote.permissionPresets', 'fileUpload', 'sidebarRight', 'sidebarRightTabs', 'uiWorkspace', 'layout', 'locale', 'contextMenus'],
      apply(ctx) {
        ctx.effect(() => {
          if (typeof document === 'undefined') return
          const style = document.createElement('style')
          style.dataset.dshGroupMode = ''
          style.textContent = css
          document.head.append(style)
          return () => style.remove()
        }, 'group-channel: styles')
        ctx.effect(() => {
          if (typeof window === 'undefined') return
          const hidden = () => { if (document.visibilityState === 'hidden') composerDrafts.flushAll() }
          window.addEventListener('pagehide', composerDrafts.flushAll)
          document.addEventListener('visibilitychange', hidden)
          return () => {
            window.removeEventListener('pagehide', composerDrafts.flushAll)
            document.removeEventListener('visibilitychange', hidden)
            composerDrafts.flushAll()
          }
        }, 'group-channel: opted-in text drafts')
        if (typeof ctx.locale?.register === 'function') {
          ctx.effect(() => ctx.locale.register(LOCALE_NS, dictionaries), 'group-channel: dictionaries')
        }
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL,
        }, props => h(ChannelPanel, { ...props, ctx })))

        ctx.slots.inject('main', () => registerChannelSessions(ctx))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL, order: 10, label: () => textFor(ctx, 'panel.label'),
        }, () => h('span', { 'aria-hidden': true, style: { fontSize: 17 } }, '▤')))

        ctx.slots.inject('sidebar.session.action', () => ctx.slots.register({
          name: 'sidebar.session.action', id: 'group-new-session', order: 100,
        }, props => h(NativeNewSession, { ...props, ctx })))

        ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions', id: 'group-channel-receipts', order: 100,
        }, props => h(ChannelHeaderReceipts, { ...props, ctx, key: props.sessionId })))
      },
    }
  },
})
