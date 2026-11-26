const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('src/webparts/powerAppsWp/components/embedSettings.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 }
}).outputText;
const exportsObject = {};
vm.runInNewContext(compiled, { exports: exportsObject, URL });
const { resolveAppUrl, resolveDimension, detectParameterNames, validateAppUrl, validateDimension, validateParameterNames } = exportsObject;
const names = ['summaryId', 'itemId', 'approvalId', 'researchId'];
const template = 'https://apps.powerapps.com/play/app?tenantId=fixed&' + names.map(n => `${n}=[${n}]`).join('&');
for (const name of names) {
  const result = new URL(resolveAppUrl(template, names.join(', '), `https://example.com/page?${name}=30`));
  assert.equal(result.searchParams.get(name), '30');
  assert.equal(result.searchParams.get('tenantId'), 'fixed');
  for (const other of names.filter(n => n !== name)) assert.equal(result.searchParams.get(other), '');
}
const special = 'a&b=1+#/ Unicode';
// A second question mark makes the record selector part of the preceding value.
const malformedRequest = 'https://apps.powerapps.com/play/app?tenantId=fixed&sourcetime=1777033428091?RecordId=[RecordId]';
assert.match(validateAppUrl(malformedRequest), /This link already has a query string\. Use & before the additional parameter/);
assert.throws(() => resolveAppUrl(malformedRequest, '', 'https://example.com/page?RecordId=396'));
const correctedRequest = new URL(resolveAppUrl(malformedRequest.replace('?RecordId=', '&RecordId='), '', 'https://example.com/page?RecordId=396'));
assert.equal(correctedRequest.searchParams.get('RecordId'), '396');
assert.equal(correctedRequest.searchParams.get('sourcetime'), '1777033428091');
assert.equal(new URL(resolveAppUrl(template, names.join(','), 'https://example.com/?itemId=' + encodeURIComponent(special))).searchParams.get('itemId'), special);
assert.equal(new URL(resolveAppUrl(template, names.join(','), 'https://example.com/?itemId=%5BresearchId%5D&researchId=99')).searchParams.get('itemId'), '[researchId]');
for (const bad of ['javascript:alert(1)', 'http://apps.powerapps.com/', 'https://apps.powerapps.com.evil.test/', 'https://evil.test/', 'https://user@apps.powerapps.com/', 'https://apps.powerapps.com:444/', 'https://apps.powerapps.com/[itemId]', 'https://apps.powerapps.com/?id=[unfinished', 'https://apps.powerapps.com/?id=[bad name]', 'https://apps.powerapps.com/?[key]=value', 'https://apps.powerapps.com/%5BitemId%5D']) {
  assert.throws(() => resolveAppUrl(bad, 'itemId', 'https://example.com/?itemId=30'), undefined, bad);
  assert.notEqual(validateAppUrl(bad), '', bad);
}
const manyNames = ['one', 'two', 'three', 'four', 'five', 'six'];
const manyTemplate = 'https://apps.powerapps.com/play/app?' + manyNames.map(n => `${n}=[${n}]`).join('&');
const manyPage = 'https://example.com/?' + manyNames.map((n,i) => `${n}=${i}`).join('&');
const manyResult = new URL(resolveAppUrl(manyTemplate, '', manyPage));
manyNames.forEach((n,i) => assert.equal(manyResult.searchParams.get(n), String(i)));
assert.equal(Array.from(detectParameterNames(manyTemplate)).join(','), manyNames.join(','));
assert.equal(Array.from(detectParameterNames('https://apps.powerapps.com/?a=[id]&b=[id]')).join(','), 'id');
assert.equal(validateAppUrl(template), '');
assert.equal(validateParameterNames('itemId, summaryId'), '');
assert.notEqual(validateParameterNames('itemId,,bad name'), '');
assert.equal(validateParameterNames(''), '');
assert.equal(validateDimension(''), '');
assert.notEqual(validateDimension('-1'), '');
assert.equal(new URL(resolveAppUrl(template, 'oldUnusedName', 'https://example.com/?itemId=77&approvalId=88')).searchParams.get('itemId'), '77');
assert.equal(resolveAppUrl('', '', 'https://example.com/'), '');
const aliasTemplate = 'https://apps.powerapps.com/play/app?tenantId=fixed&itemId=[recordId]';
// Parameter resolution must be independent of the SharePoint site and application-specific names.
const requestPage = 'https://example.sharepoint.com/sites/Example/SitePages/AppPage.aspx?RecordID=123';
const requestTemplate = 'https://apps.powerapps.com/play/app?tenantId=fixed&RecordID=[RecordID]';
const requestResult = new URL(resolveAppUrl(requestTemplate, '', requestPage));
for (const [host, site, name, value] of [
  ['first.sharepoint.com', 'Finance', 'PurchaseNumber', 'A-42'],
  ['second.sharepoint.com', 'HR', 'employee_code', 'person&42'],
  ['third.sharepoint.com', 'Support', 'ticket.ref', '007']
]) {
  const source = `https://${host}/sites/${site}/SitePages/AnyPage.aspx?${name}=${encodeURIComponent(value)}`;
  const app = `https://apps.powerapps.com/play/app?tenantId=fixed&${name}=[${name}]`;
  assert.equal(new URL(resolveAppUrl(app, '', source)).searchParams.get(name), value);
}
assert.equal(requestResult.searchParams.get('RecordID'), '123');
assert.equal(requestResult.searchParams.get('tenantId'), 'fixed');
assert.equal(requestResult.searchParams.has('itemId'), false);
assert.equal(new URL(resolveAppUrl('https://apps.powerapps.com/play/app?itemId=[RecordID]', '', requestPage)).searchParams.get('itemId'), '123');
assert.equal(new URL(resolveAppUrl(requestTemplate, '', requestPage.replace('RecordID=', 'recordId='))).searchParams.get('RecordID'), '');
assert.equal(new URL(resolveAppUrl('https://apps.powerapps.com/play/app?tenantId=fixed', 'RecordID', requestPage)).searchParams.has('RecordID'), false);
assert.equal(new URL(resolveAppUrl(aliasTemplate, 'recordId', 'https://example.com/page?recordId=30')).searchParams.get('itemId'), '30');
assert.equal(new URL(resolveAppUrl('https://apps.powerapps.com/play/app?tenantId=fixed', '', 'https://example.com/page?itemId=30')).searchParams.get('itemId'), null);
assert.equal(resolveDimension('800', '600px'), '800px');
assert.equal(resolveDimension('100%', '600px'), '100%');
assert.equal(resolveDimension('80vh', '400px'), '80vh');
for (const bad of ['0', '-1', '100%px', 'expression(alert(1))']) assert.equal(resolveDimension(bad, '600px'), '600px');
console.log('Deep-link, URL validation, encoding, and dimension checks passed.');
