const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const renderer = require('react-test-renderer');
const { act } = renderer;
const base = 'src/webparts/powerAppsWp/components/';
const windowMock = {
  location: { href: 'https://example.com/page?itemId=30&approvalId=40' }
};
function load(file, dependencies = {}, sandboxOverrides = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(base + file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, jsx: ts.JsxEmit.React }
  }).outputText;
  vm.runInNewContext(code, { exports, URL, Error, window: windowMock,
    require: name => Object.hasOwn(dependencies, name) ? dependencies[name] : name === 'react' ? React : name.endsWith('.png') ? { default: 'welcome.png' } : require(name),
    ...sandboxOverrides
  }, { filename: file });
  return exports;
}
const helpers = load('embedSettings.ts');
const heights = load('iframeHeight.ts', { './embedSettings': helpers });
const responsive = load('useResponsiveIframeHeight.ts');
const Component = load('PowerAppsWp.tsx', {
  './embedSettings': helpers, './iframeHeight': heights, './useResponsiveIframeHeight': responsive,
  './PowerAppsWp.module.scss': { default: {} }
}).default;
const defaults = { appUrl: 'https://apps.powerapps.com/play/app?itemId=[itemId]&approvalId=[approvalId]', paramNames: '', width: '', height: '', isEditMode: true, openPropertyPane: () => {} };
let view;
act(() => { view = renderer.create(React.createElement(Component, defaults)); });
assert.equal(new URL(view.root.findByType('iframe').props.src).searchParams.get('itemId'), '30');
assert.equal(view.root.findByType('iframe').props.style.width, '100%');
assert.equal(view.root.findByType('iframe').props.style.height, '70vh');
const originalIframe = view.root.findByType('iframe');
const originalSrc = originalIframe.props.src;
act(() => { view.update(React.createElement(Component, { ...defaults, heightMode: 'expanded' })); });
assert.equal(view.root.findByType('iframe'), originalIframe);
assert.equal(originalIframe.props.src, originalSrc);
assert.equal(originalIframe.props.style.height, '1500px');
assert.equal(view.root.findAllByType('a').length, 0);
assert.equal(view.root.findAllByProps({ role: 'status' }).length, 0);
// Exercise the rendered iframe using a generic page and exact parameter casing.
const originalPageUrl = windowMock.location.href;
windowMock.location.href = 'https://example.sharepoint.com/sites/Example/SitePages/AppPage.aspx?RecordId=396';
for (const appParameter of ['RecordId', 'RecordID', 'requestId']) {
  act(() => { view.update(React.createElement(Component, {
    ...defaults,
    appUrl: `https://apps.powerapps.com/play/request-app?tenantId=fixed&${appParameter}=[RecordId]`
  })); });
  const iframeUrl = new URL(view.root.findByType('iframe').props.src);
  assert.equal(iframeUrl.searchParams.get(appParameter), '396');
  assert.equal(iframeUrl.searchParams.get('tenantId'), 'fixed');
  assert.equal(iframeUrl.searchParams.has('itemId'), false);
}
act(() => { view.update(React.createElement(Component, {
  ...defaults, appUrl: 'https://apps.powerapps.com/play/request-app?RecordID=[RecordID]'
})); });
assert.equal(new URL(view.root.findByType('iframe').props.src).searchParams.get('RecordID'), '');
windowMock.location.href = originalPageUrl;
act(() => { view.update(React.createElement(Component, { ...defaults, appUrl: 'https://apps.powerapps.com/play/other?record=[approvalId]', width: '800', height: '500px' })); });
assert.equal(new URL(view.root.findByType('iframe').props.src).pathname, '/play/other');
assert.equal(new URL(view.root.findByType('iframe').props.src).searchParams.get('record'), '40');
assert.equal(view.root.findByType('iframe').props.style.width, '800px');
assert.equal(view.root.findByType('iframe').props.style.height, '500px');
assert.equal(view.root.findAllByProps({ role: 'status' }).length, 0);
act(() => { view.update(React.createElement(Component, { ...defaults, appUrl: 'javascript:alert(1)' })); });
assert.equal(view.root.findAllByType('iframe').length, 0);
assert.equal(view.root.findAllByType('a').length, 0);
assert.equal(view.root.findAllByProps({ role: 'alert' }).length, 1);
act(() => { view.update(React.createElement(Component, { ...defaults, appUrl: '', isEditMode: false })); });
assert.equal(view.root.findAllByType('button').length, 0);
let opened = false;
act(() => { view.update(React.createElement(Component, { ...defaults, appUrl: '', openPropertyPane: () => { opened = true; } })); });
act(() => { view.root.findByType('button').props.onClick(); });
assert.equal(opened, true);
act(() => { view.unmount(); });
console.log('Component settings, Power Apps managed loading, CTA removal, and responsive defaults checks passed.');

const { resolveIframeHeight } = heights;
const geometry = { width: 960, viewportHeight: 1080, top: 200 };
assert.equal(resolveIframeHeight({}, '80vh', geometry), '80vh');
assert.equal(resolveIframeHeight({ heightMode: 'fitViewport' }, '', geometry), '830px');
assert.equal(resolveIframeHeight({ heightMode: 'fitViewport', bottomSpacing: '25' }, '', geometry), '855px');
assert.equal(resolveIframeHeight({ heightMode: 'fitViewport', maxHeight: '700' }, '', geometry), '700px');
assert.equal(resolveIframeHeight({ heightMode: 'fitViewport', minHeight: '900', maxHeight: '700' }, '', geometry), '900px');
assert.equal(resolveIframeHeight({ heightMode: 'fullViewport', viewportOffset: '0' }, '', geometry), '1080px');
assert.equal(resolveIframeHeight({ heightMode: 'fullViewport', viewportOffset: '-100' }, '', geometry), '980px');
for (const [aspectRatio, height] of [['16:9', 540], ['16:10', 600], ['4:3', 720], ['1:1', 960], ['custom', 640]]) {
  assert.equal(resolveIframeHeight({ heightMode: 'aspectRatio', aspectRatio, customAspectRatio: '1.5' }, '', geometry), `${height}px`);
}
assert.equal(resolveIframeHeight({ heightMode: 'aspectRatio' }, ''), '500px');
assert.equal(resolveIframeHeight({ heightMode: 'expanded', expandedHeight: 'invalid' }, ''), '1500px');
assert.equal(resolveIframeHeight({ heightMode: 'expanded', expandedHeight: '1700' }, ''), '1700px');
console.log('Responsive height calculations, ratio presets, limits, and invalid settings checks passed.');

const resizeEvents = new Map();
const viewportEvents = new Map();
const documentEvents = new Map();
const frames = new Map();
const eventTarget = events => ({
  addEventListener: (name, listener) => events.set(name, listener),
  removeEventListener: (name, listener) => {
    assert.equal(events.get(name), listener);
    events.delete(name);
  }
});
let resizeObserver;
let nextFrame = 0;
const viewport = { ...eventTarget(viewportEvents), height: 1080, offsetTop: 0 };
const simulatedWindow = {
  ...windowMock, ...eventTarget(resizeEvents), visualViewport: viewport,
  requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
  cancelAnimationFrame: id => frames.delete(id)
};
const simulatedHook = load('useResponsiveIframeHeight.ts', {}, {
  window: simulatedWindow,
  document: eventTarget(documentEvents),
  ResizeObserver: class {
    constructor(callback) { this.callback = callback; this.targets = []; resizeObserver = this; }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  }
});
const ResponsiveComponent = load('PowerAppsWp.tsx', {
  './embedSettings': helpers, './iframeHeight': heights, './useResponsiveIframeHeight': simulatedHook,
  './PowerAppsWp.module.scss': { default: {} }
});
const section = {};
const iframeNode = { parentElement: { parentElement: section }, getBoundingClientRect: () => geometry };
act(() => {
  view = renderer.create(React.createElement(ResponsiveComponent.default, { ...defaults, heightMode: 'fitViewport' }), {
    createNodeMock: element => element.type === 'iframe' ? iframeNode : null
  });
});
assert.deepEqual(resizeObserver.targets, [section]);
assert.equal(view.root.findByType('iframe').props.style.height, '830px');
assert.equal(resizeEvents.has('scroll'), false);
viewport.height = 1000;
resizeEvents.get('resize')();
viewportEvents.get('resize')();
resizeObserver.callback([]);
assert.equal(frames.size, 1);
const [frameId, frame] = frames.entries().next().value;
frames.delete(frameId);
act(() => frame());
assert.equal(view.root.findByType('iframe').props.style.height, '750px');
documentEvents.get('fullscreenchange')();
act(() => view.unmount());
assert.equal(resizeObserver.disconnected, true);
assert.equal(resizeEvents.size + viewportEvents.size + documentEvents.size + frames.size, 0);
console.log('Responsive measurement, event batching, and cleanup checks passed.');

// The custom property-pane fields preserve validation and SPFx change notifications.
let tooltipOpened = 0;
let mountedElement;
let disposed = false;
let helpCounter = 0;
const TooltipStub = props => {
  React.useImperativeHandle(props.componentRef, () => ({ show: () => { tooltipOpened++; }, dismiss: () => {} }));
  return React.createElement('span', { 'data-tooltip': props.content }, props.children);
};
const ButtonStub = props => React.createElement('button', { onClick: props.onClick, 'aria-label': props.ariaLabel, 'aria-describedby': props['aria-describedby'] });
const TextFieldStub = props => React.createElement('div', {},
  props.onRenderLabel({ id: 'sample-input' }, labelProps => React.createElement('label', { htmlFor: labelProps.id }, props.label)),
  React.createElement('input', { value: props.value, onChange: props.onChange }));
const helpModule = load('PropertyPaneHelpTextField.tsx', {
  'react-dom': { render: element => { mountedElement = element; }, unmountComponentAtNode: () => { disposed = true; } },
  '@fluentui/react/lib/TextField': { TextField: TextFieldStub },
  '@fluentui/react/lib/Button': { IconButton: ButtonStub },
  '@fluentui/react/lib/Tooltip': { TooltipHost: TooltipStub, TooltipDelay: { zero: 0 } },
  '@fluentui/react/lib/Utilities': { getId: prefix => prefix + ++helpCounter },
  '@microsoft/sp-property-pane': { PropertyPaneFieldType: { Custom: 1 } }
});
const changes = [];
const validate = value => value === 'bad' ? 'Invalid value' : '';
const field = helpModule.PropertyPaneHelpTextField('width', { label: 'Width', helpText: 'Choose a width.', getValue: () => '800', validate });
assert.equal(field.targetProperty, 'width');
field.properties.onRender({}, undefined, (...args) => changes.push(args));
let fieldView;
act(() => { fieldView = renderer.create(mountedElement); });
assert.equal(fieldView.root.findByType('input').props.value, '800');
assert.equal(fieldView.root.findByType(TextFieldStub).props.description, undefined);
assert.equal(fieldView.root.findByType(TextFieldStub).props.onGetErrorMessage, validate);
assert.equal(fieldView.root.findByType(TooltipStub).props.content, 'Choose a width.');
assert.equal(fieldView.root.findByType('button').props['aria-label'], 'Help for Width');
assert.ok(fieldView.root.findByType('button').props['aria-describedby']);
act(() => { fieldView.root.findByType('button').props.onClick(); });
assert.equal(tooltipOpened, 1);
act(() => { fieldView.root.findByType('input').props.onChange({}, '900'); });
assert.deepEqual(changes.pop(), ['width', '900', true]);
act(() => { fieldView.root.findByType('input').props.onChange({}, 'bad'); });
assert.deepEqual(changes.pop(), ['width', 'bad', false]);
assert.equal(fieldView.root.findByType('input').props.value, 'bad');
act(() => { fieldView.unmount(); });
field.properties.onDispose({});
assert.equal(disposed, true);
console.log('Property-pane tooltip, accessible label, validation, change callback, and disposal checks passed.');

const guideText = fs.readFileSync('src/webparts/powerAppsWp/help/README.md', 'utf8');
const revoked = [];
let guideBlob;
const GuideURL = { createObjectURL: blob => { guideBlob = blob; return 'blob:user-guide'; }, revokeObjectURL: url => revoked.push(url) };
const PanelStub = props => props.isOpen ? React.createElement('section', {}, props.children) : null;
const GuideButtonStub = props => React.createElement('button', { onClick: props.onClick }, props.text);
const guideModule = load('PropertyPaneUserGuide.tsx', {
  'react-dom': { render: () => {}, unmountComponentAtNode: () => {} },
  '@fluentui/react/lib/Button': { DefaultButton: GuideButtonStub },
  '@fluentui/react/lib/Panel': { Panel: PanelStub, PanelType: { large: 1 } },
  '@microsoft/sp-property-pane': { PropertyPaneFieldType: { Custom: 1 } },
  '../help/README.md': { default: guideText },
  './UserGuide.module.scss': { default: {} }
}, { URL: GuideURL, Blob });
let guideView;
act(() => { guideView = renderer.create(React.createElement(guideModule.UserGuide)); });
assert.equal(guideView.root.findByType(PanelStub).props.isOpen, false);
act(() => { guideView.root.findByType('button').props.onClick(); });
assert.equal(guideView.root.findByType(PanelStub).props.isOpen, true);
assert.equal(guideView.root.findByType('a').props.download, 'Power-Apps-Embed-README.md');
assert.equal(guideView.root.findByType('a').props.href, 'blob:user-guide');
assert.equal(guideBlob.type, 'text/markdown;charset=utf-8');
assert.ok(guideView.root.findAllByType('pre').length > 10);
assert.ok(guideText.includes('Use no deep-link parameters'));
assert.ok(guideText.includes('Use one parameter'));
assert.ok(guideText.includes('Support several screen parameters'));
assert.ok(guideText.includes('itemId=[recordId]'));
act(() => { guideView.root.findByType(PanelStub).props.onDismiss(); });
assert.deepEqual(revoked, ['blob:user-guide']);
assert.equal(guideView.root.findAllByType('a').length, 0);
act(() => { guideView.unmount(); });
let safeView;
act(() => { safeView = renderer.create(React.createElement(guideModule.ReadmeContent, { markdown: '# Example\n\n<script>alert(1)</script>\n\n```text\nitemId=[recordId]\n```' })); });
assert.equal(safeView.root.findAllByType('script').length, 0);
assert.equal(safeView.root.findByType('p').children.join(''), '<script>alert(1)</script>');
act(() => { safeView.unmount(); });
console.log('Bundled README opening, download, safe rendering, and cleanup checks passed.');
