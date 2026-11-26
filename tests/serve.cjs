const assert = require('node:assert/strict');
const serve = require('../config/serve.json');
const customize = require('../config/spfx-customize-webpack.js');
const { SPFxDebugPageUrlUtilities } = require('../node_modules/@microsoft/spfx-heft-plugins/lib-commonjs/plugins/webpackConfigurationPlugin/SPFxDebugPageUrlUtilities.js');
const terminal = { writeVerboseLine() {}, writeWarningLine(message) { throw new Error(message); } };
const originalPage = serve.initialPage;
const customizationSession = { parameters: {
  getStringParameter() { throw new Error('Parameter "--serve-config" not found.'); }
} };
try {
  for (const query of ['RecordId=396', 'itemId=30', 'EmployeeId=42&source=a%26b&tag=one&tag=two']) {
    serve.initialPage = 'https://example.sharepoint.com/sites/Other/SitePages/Requests.aspx?' + query;
    const generated = new SPFxDebugPageUrlUtilities(terminal).getServeInitialPageFromConfiguration(serve).href;
    const config = { devServer: { open: generated } };
    customize(config, customizationSession);
    const launch = new URL(config.devServer.open);
    const expected = new URL(serve.initialPage);
    for (const key of new Set(expected.searchParams.keys())) {
      assert.deepEqual(launch.searchParams.getAll(key), expected.searchParams.getAll(key));
    }
    assert.equal(launch.searchParams.get('debug'), 'true');
    assert.ok(launch.searchParams.get('debugManifestsFile'));
  }
  const otherPage = { devServer: { open: 'https://example.sharepoint.com/sites/Another/Page.aspx?debug=true' } };
  customize(otherPage, customizationSession);
  assert.equal(new URL(otherPage.devServer.open).searchParams.has('RecordId'), false);
  const noBrowser = { devServer: { open: undefined } };
  customize(noBrowser);
  assert.equal(noBrowser.devServer.open, undefined);
  const production = {};
  customize(production);
  assert.equal(production.devServer, undefined);
} finally {
  serve.initialPage = originalPage;
}
console.log('SPFx development launch preserves page parameters, debug settings, and no-browser behavior.');
