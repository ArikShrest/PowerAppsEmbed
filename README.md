# Power Apps Embed web part

An SPFx web part for embedding a canvas app in SharePoint Online with query-string deep links.

## Development

Use **Node 22.14.0 or newer within Node 22**, SPFx **1.23.2**, and React/React DOM **17.0.1**. React is pinned to the version supported by this SPFx release. The project now uses Heft; the old Gulp runner and isolated Node 18 runtime are no longer needed.

```powershell
npm ci --ignore-scripts
npm test
npm run build
npm start -- --nobrowser
```

`npm start -- --nobrowser` serves HTTPS on port 4321. No SharePoint page URL or record ID is configured in `config/serve.json`. Open the page you want to test and include `debugManifestsFile=https://localhost:4321/temp/build/manifests.js` in its query string (use `?` for the first parameter or `&` after existing parameters). Keep the page's real request parameters in that URL. Sign into your tenant and approve loading debug scripts if prompted. If the development certificate is not trusted, run `npm run trust-dev-cert` and accept the certificate prompt. You can optionally set `initialPage` in your local serve configuration for automatic browser launch; its query parameters are preserved.

At runtime, the web part reads query parameters from the current browser page URL, regardless of its tenant, site, or page name. For example, an App URL containing `&itemId=[itemId]` receives `itemId=30` when the SharePoint page is opened with `?itemId=30`. Configure the Power Apps App URL in the web part settings on each page.

## Configure the web part

| Setting | Behavior |
| --- | --- |
| App URL | HTTPS URL on `apps.powerapps.com`. Put placeholders such as `[itemId]` in query parameter values. |
| Width | Optional positive pixels or CSS units, such as `800`, `800px`, `100%`, or `40rem`. Defaults to the column width. The app is centered when narrower than the column, and explicit widths are capped at the container width on small screens. |
| Responsive Height Settings | Choose a height mode and configure the fields shown for that mode. New web parts start at 800 pixels. |
| Automatically detected page parameters | Read-only list detected from placeholders such as `[RecordId]`. Configure forwarding in App URL; no separate parameter list is needed. Names are case-sensitive. |

Hover over, focus, or tap the information icon beside each field label to see its help text. Validation errors still appear directly below the fields in the settings panel. Existing saved App URL, width, height, and parameter-list properties remain compatible. Existing explicit dimensions are respected.

### Add parameters directly in App URL

The editable parameter-list field has been removed. Add each parameter directly in **App URL** using `parameterName=[pageParameterName]`. The web part detects the placeholders automatically and shows them in **Automatically detected page parameters**.

1. Paste the app's Web link from Power Apps into **App URL**. Keep existing values such as `tenantId` and `sourcetime`.
2. If the link already contains `?`, append `&RecordId=[RecordId]`. If it has no query string, start with `?RecordId=[RecordId]`.
3. Confirm that the detected list shows `RecordId`, then save and publish the SharePoint page.
4. Open the SharePoint page with `?RecordId=396` (or `&RecordId=396` if that page link already has a query string). Power Apps receives `RecordId=396`, available through `Param("RecordId")`.

Names are case-sensitive: `[RecordId]` reads `RecordId`, not `recordId`. Put placeholders in the configured App URL; use actual values in the SharePoint link you share.

If you see **This link already has a query string. Use & before the additional parameter—for example, &RecordId=[RecordId].**, replace the extra `?` before the added parameter with `&`:

```text
Incorrect: ...?tenantId=TENANT_ID&sourcetime=123?RecordId=[RecordId]
Correct:   ...?tenantId=TENANT_ID&sourcetime=123&RecordId=[RecordId]
```

Example App URL with several parameters:

```text
https://apps.powerapps.com/play/e/ENVIRONMENT_ID/a/APP_ID?tenantId=TENANT_ID&itemId=[itemId]&summaryId=[summaryId]&researchId=[researchId]&approvalId=[approvalId]
```

Example SharePoint page link:

```text
https://TENANT.sharepoint.com/sites/Example/SitePages/AppPage.aspx?itemId=30
```

The iframe receives `itemId=30`. Power Apps uses `Param("itemId")` to choose the screen or record. There is no fixed number of placeholders. Multiple page parameters are forwarded together, missing values become empty strings, and values are safely encoded. Fixed URL values such as tenant ID are preserved. Use only one `?` to start the query string; separate subsequent parameters with `&`.

Click **How to use this application** in the configuration panel to open the bundled README, including no-parameter, one-parameter, and multiple-parameter examples, recordId mapping, and App.OnStart / App.StartScreen formulas. Download the same README from the guide. Its source is [the user guide](src/webparts/powerAppsWp/help/README.md). Power Apps handles its own loading display; the web part adds no loading message or delay timer. Cross-origin browser rules prevent the web part from confirming whether authentication inside Power Apps succeeded. No separate open-in-new-tab CTA is shown.

Embedding does not grant access to the app or its data. Share the app and configure data-source permissions separately. Record IDs from the page URL are user-controlled; authorize access in the data source. Power Apps controls precedence when multiple deep links are supplied.

## Responsive height

Edit the SharePoint page, open the web part properties, and select a mode under **Responsive Height Settings**. Preview the changes on the page, then save or publish.

| Mode | How it sizes the app |
|---|---|
| Fixed Height | Uses the configured pixel height. Existing saved CSS dimensions still work. A blank height uses `70vh`. |
| Fit Browser Viewport | Uses the visible viewport below the app's top edge, with 50 pixels of bottom spacing by default. The height updates on viewport resize and detected layout changes. Scrolling alone leaves the height stable. |
| Full Browser Height | Uses the full visible viewport minus an offset of 100 pixels by default. The SharePoint page can extend below the fold. |
| Responsive Aspect Ratio | Uses the rendered app width and a ratio of 16:9, 16:10, 4:3, 1:1, or a custom width divided by height. For example, 1.5 represents 3:2. |
| Expanded Content Height | Uses a manually configured height of 1500 pixels by default. Use this for longer forms, dashboards, or galleries. |

Fit, Full, and Aspect Ratio modes start with a 500-pixel minimum. Leave the maximum blank for no configured upper limit. On smaller screens the minimum can extend the frame below the fold. Width settings and URL parameter handling apply to every mode.

The SharePoint page and Power Apps run on different origins. Microsoft's [canvas-app embedding documentation](https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/embed-apps-dev) describes iframe sizing and URL parameters. It provides no API for reading the canvas app's internal content height. Expanded Content Height is manual, and Power Apps can still scroll internally.

For a viewport-responsive canvas app, turn off **Scale to fit**, **Lock aspect ratio**, and **Lock orientation** in Power Apps Studio. Use `App.Width` and `App.Height` for screen sizing where the screen should match the available app viewport. Use responsive containers, forms, and galleries so controls can resize, wrap, or scroll as needed. Save and publish the app before testing it in SharePoint. See [Microsoft's responsive layout guidance](https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/create-responsive-layout).

### SharePoint verification checklist

- Open an existing page with both saved dimensions and a blank height. Confirm the existing sizing, app title, URL parameters, authentication, and deep links.
- On a new web part, check the 800-pixel preset, all five modes, all ratio choices including Custom, and minimum and optional maximum bounds. Enter invalid values and verify validation and the last valid preview.
- Resize the browser, enter and exit fullscreen, rotate a mobile device, and test zoom at 100%, 125%, 150%, and 200%. Scroll the page and verify that scrolling alone leaves the frame height stable.
- Test narrow and wide viewports in one-column, multi-column, and supported full-width sections. Change the layout above the app and open and close the property pane in Fit mode.
- Test both edit and published display modes. Save and reopen the page to confirm settings persist. Use two web parts with different modes and verify independent sizing.
- In Power Apps, navigate to another screen and enter unsaved data, then change the iframe height or resize the browser. Confirm the app stays on the same screen with the data intact. Check keyboard navigation and access to overflow content.
- Remove the web part and check browser diagnostics for resize observer loops, cross-origin errors, or continued resize callbacks.

## Production package

```powershell
npm run package
```

The command performs a clean production build and creates `sharepoint/solution/power-apps-wp.sppkg`, solution version **1.0.13.0**. Upload the package to the SharePoint App Catalog, replace the existing package, and approve deployment through the catalog. Follow the verification checklist on a test page before production rollout.

## Tests and security checks

- `npm test`: deep-link resolution, more than four placeholders, missing and simultaneous values, special-character encoding, destination validation, sizing, configuration updates, absence of web part loading messages, development launch query preservation, CTA removal, and cleanup.
- `npm run lint`: SPFx ESLint rules.
- `npm run audit`: npm advisory scan, failing on high or critical findings. Includes development dependencies.
- `.github/workflows/validate.yml`: Node 22 tests, lint, production packaging, and dependency scanning on pushes, pull requests, manual runs, and weekly schedules.
- `.github/dependabot.yml`: weekly dependency and GitHub Actions update checks. React updates are held for coordinated SPFx upgrades.

The GitHub workflows run after this project is pushed to a GitHub repository with Actions enabled. No publishing or tenant deployment occurs in CI. Security overrides in `package.json` retain fixes for the previously reported dependency advisories; review them during future SPFx upgrades. A passing targeted dependency check is not a claim that the entire dependency tree has no advisories.

The migration audit on October 27, 2026 reported zero high or critical findings, eight moderate findings, and three low findings. All remaining findings were in development dependencies. The raw results are saved in `audit-review.json`.

## Migration notes

The migration replaces Gulp with the SPFx Heft rig, updates all SPFx packages together, adopts the ESLint flat configuration, and uses the system Node 22 installation. An upgrade analysis and the previous local dependency tree were retained under ignored `.tools/` for reference in this workspace. They are not required for a fresh checkout.
