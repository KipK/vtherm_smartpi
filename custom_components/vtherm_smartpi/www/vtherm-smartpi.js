const Ie = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], At = [1, 2, 3, "full"], Et = [1, 2, 3];
class kt extends Error {
  /** The problems of the definition. */
  issues;
  /**
   * @param issues - The problems of the definition.
   */
  constructor(e) {
    super(`The plugin definition is not valid:
${e.map((t) => `  ${t.path}: ${t.message}`).join(`
`)}`), this.name = "UiPluginValidationError", this.issues = e;
  }
}
const Pt = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], Ot = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], oe = ["first", "last", "before", "after", "replace", "remove"], It = ["order", "priority", "position", "weight"];
function S(i) {
  return typeof i == "object" && i !== null && !Array.isArray(i);
}
function x(i) {
  return typeof i == "string" && i.trim() !== "";
}
function b(i) {
  return typeof i == "string" ? JSON.stringify(i) : String(i);
}
function Tt(i, e, t) {
  if (!S(i))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const s = Object.keys(i), n = s.filter((o) => !oe.includes(o));
  for (const o of n)
    t.push({ path: `${e}.${o}`, message: `Unknown placement form '${o}', expected one of ${oe.join(", ")}. A numeric order is not supported` });
  const r = s.filter((o) => oe.includes(o));
  if (r.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${r.length === 0 ? "none" : r.join(" and ")}` }), !1;
  const a = r[0], l = i[a];
  return (a === "first" || a === "last") && l !== !0 ? (t.push({ path: `${e}.${a}`, message: `The value of '${a}' must be true, got ${b(l)}` }), !1) : a !== "first" && a !== "last" && !x(l) ? (t.push({ path: `${e}.${a}`, message: `The value of '${a}' must be the identifier of a contribution, got ${b(l)}` }), !1) : n.length === 0;
}
function Te(i, e, t, s) {
  e in i && !x(i[e]) && s.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${b(i[e])}` });
}
function le(i, e, t, s, n) {
  x(i[e]) || s.push({ path: `${t}.${e}`, message: `'${e}' is required: ${n}` });
}
const J = ["general_config", "thermostat_config"];
function Ct(i, e, t, s) {
  J.includes(i) ? e !== "component" && e !== "dashboard" && s.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${b(e)}` }) : s.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${J.join(" and ")}` });
}
function Ce(i, e, t, s, n) {
  J.includes(i) ? n !== void 0 && s.push({ path: `${t}.${e}`, message: n }) : s.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${J.join(" and ")}` });
}
const Me = ["global_widget", "thermostat_widget"], ze = ["columns", "rows"];
function Mt(i, e, t, s) {
  if (!Me.includes(i)) {
    s.push({ path: t, message: `'size' is only accepted by the contributions of ${Me.join(" and ")}` });
    return;
  }
  if (!S(e)) {
    s.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${b(e)}` });
    return;
  }
  for (const n of Object.keys(e).filter((r) => !ze.includes(r)))
    s.push({ path: `${t}.${n}`, message: `Unknown key '${n}' of 'size', expected ${ze.join(" or ")}` });
  "columns" in e && !At.includes(e.columns) && s.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${b(e.columns)}` }), "rows" in e && !Et.includes(e.rows) && s.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${b(e.rows)}` });
}
function zt(i, e, t, s, n) {
  if (!S(t)) {
    n.push({ path: s, message: "A contribution must be an object" });
    return;
  }
  const r = `${i}.`, a = t.id;
  x(a) ? (!a.startsWith(r) || a.length === r.length) && n.push({ path: `${s}.id`, message: `The identifier ${b(a)} must start with the identifier of the plugin and a dot, followed by a name (${r}<name>)` }) : n.push({ path: `${s}.id`, message: "'id' is required and must be a non-empty string" });
  for (const o of It)
    o in t && n.push({ path: `${s}.${o}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let l = !1;
  return "placement" in t && (Tt(t.placement, `${s}.placement`, n), l = S(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && n.push({ path: `${s}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${b(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && n.push({ path: `${s}.visible`, message: "'visible' must be a function" }), l || (Pt.includes(e) && le(t, "title", s, n, "the key of the title in the translation catalog of the plugin"), Ot.includes(e) && le(t, "component", s, n, "the tag name of the custom element"), e === "tab_page" && le(t, "tab", s, n, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && n.push({ path: `${s}.zone`, message: `'zone' must be "start" or "end", got ${b(t.zone)}` }), "save_actions" in t && Ct(e, t.save_actions, `${s}.save_actions`, n), "status" in t && Ce(e, "status", s, n, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && Ce(e, "feature", s, n, x(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && Mt(e, t.size, `${s}.size`, n), Te(t, "icon", s, n), Te(t, "group", s, n)), x(a) ? a : void 0;
}
function Nt(i) {
  const e = [];
  if (!S(i))
    return [{ path: "definition", message: "The definition must be an object with an 'id' and 'contributions'" }];
  const t = i.id;
  x(t) || e.push({ path: "id", message: "'id' is required and must be a non-empty string" });
  const s = i.translations;
  (!S(s) || !S(s.english)) && e.push({ path: "translations", message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog" });
  const n = i.contributions;
  if (!S(n))
    return e.push({ path: "contributions", message: "'contributions' is required and must be an object with the contributions by hook" }), e;
  for (const [r, a] of Object.entries(n)) {
    if (!Ie.includes(r)) {
      e.push({ path: `contributions.${r}`, message: `Unknown hook '${r}', expected one of ${Ie.join(", ")}` });
      continue;
    }
    if (!Array.isArray(a)) {
      e.push({ path: `contributions.${r}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const l = /* @__PURE__ */ new Map();
    a.forEach((o, h) => {
      const u = `contributions.${r}[${h}]`, g = zt(x(t) ? t : "", r, o, u, e);
      if (g !== void 0) {
        const m = l.get(g);
        m !== void 0 ? e.push({ path: `${u}.id`, message: `The identifier ${b(g)} is already used by contributions.${r}[${m}]` }) : l.set(g, h);
      }
    });
  }
  return e;
}
function Dt(i) {
  const e = Nt(i);
  if (e.length > 0)
    throw new kt(e);
}
class Rt extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const Lt = "VThermUiPluginRegistry";
function Ht() {
  const i = globalThis[Lt];
  if (i === void 0)
    throw new Rt();
  return i;
}
function Ut(i) {
  Dt(i), Ht().register(i);
}
function ge(i) {
  return i.trim().toLowerCase().replace(/_/g, "-");
}
function Ne(i) {
  const e = ge(i), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((s) => s !== ""))];
}
function jt(i) {
  return typeof i == "function";
}
function qt(i) {
  const e = Object.keys(i), t = i.default, s = Object.prototype.toString.call(i) === "[object Module]" && "default" in i, n = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return s || n ? t : i;
}
function Vt(i, e, t) {
  const s = new Intl.PluralRules(e).select(t);
  return i[s] ?? i.other;
}
function Wt(i, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", i]]), s = /* @__PURE__ */ new Map();
  for (const [h, u] of Object.entries(e))
    jt(u) ? s.set(ge(h), u) : t.set(ge(h), u);
  const n = [], r = /* @__PURE__ */ new Set();
  let a = "en";
  const l = (h) => {
    const u = `${h.code}|${h.language}|${h.key}|${h.detail ?? ""}`;
    r.has(u) || (r.add(u), n.push(h));
  }, o = (h, u, g = {}) => {
    const m = Ne(h);
    for (const f of m) {
      const y = t.get(f)?.[u];
      if (y === void 0)
        continue;
      f === "en" && m.some((w) => w !== "en" && t.has(w)) && l({ code: "fallback", language: h, key: u });
      let T;
      if (typeof y == "string")
        T = y;
      else {
        const w = g.count;
        typeof w != "number" && l({ code: "missing_param", language: h, key: u, detail: "count" }), T = Vt(y, f, typeof w == "number" ? w : Number.NaN);
      }
      return T.replace(/\{(\w+)\}/g, (w, C) => {
        const Oe = g[C];
        return Oe === void 0 ? (l({ code: "missing_param", language: h, key: u, detail: C }), w) : String(Oe);
      });
    }
    return l({ code: "missing_key", language: h, key: u }), u;
  };
  return {
    english: i,
    catalogs: e,
    t: (h, u) => o(a, h, u),
    get language() {
      return a;
    },
    async setLanguage(h) {
      a = h, await Promise.all(Ne(h).filter((u) => s.has(u) && !t.has(u)).map(async (u) => {
        try {
          const g = await s.get(u)();
          t.set(u, qt(g));
        } catch (g) {
          s.delete(u), l({ code: "load_failed", language: u, key: "", detail: g instanceof Error ? g.message : String(g) });
        }
      }));
    },
    resolve: o,
    get warnings() {
      return n;
    }
  };
}
const De = {
  settings: "core:settings"
}, Ft = "versatile_thermostat", Re = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function Bt(i, e) {
  const t = i.devices, s = i.entities;
  if (t === void 0 || s === void 0 || typeof e != "string" || e === "")
    return Re;
  const n = Object.values(t).find((o) => (o.identifiers ?? []).some((h) => h[0] === Ft && h[1] === e));
  if (n === void 0)
    return Re;
  const r = [], a = {};
  let l;
  for (const o of Object.values(s)) {
    if (o.device_id !== n.id)
      continue;
    const h = o.entity_id.slice(0, Math.max(0, o.entity_id.indexOf("."))), u = typeof o.translation_key == "string" && o.translation_key !== "" ? o.translation_key : void 0;
    r.push({ entityId: o.entity_id, domain: h, translationKey: u, platform: o.platform }), u !== void 0 && !(u in a) && (a[u] = o.entity_id), h === "climate" && l === void 0 && (l = o.entity_id);
  }
  return { deviceId: n.id, entities: r, climate: l, byKey: a };
}
const Kt = ["sensor", "binary_sensor"];
function Le(i) {
  const e = i.domains ?? [], t = i.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const s = i.device_class_domains ?? Kt, n = e.length === 0 ? [...s] : e.filter((a) => s.includes(a)), r = e.filter((a) => !s.includes(a));
  return [
    ...n.length === 0 ? [] : [{ domain: n, device_class: [...t] }],
    ...r.length === 0 ? [] : [{ domain: r }]
  ];
}
function R(i, e) {
  return e === void 0 ? {} : { [i]: e };
}
function G(i) {
  switch (i.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...R("min", i.min),
          ...R("max", i.max),
          step: i.step ?? (i.type === "integer" ? 1 : "any"),
          mode: "box",
          ...R("unit_of_measurement", i.unit)
        }
      };
    case "text":
      return { text: i.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...R("filter", Le(i)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: i.reorder ?? !0, ...R("filter", Le(i)) } };
    case "select":
      return { select: { options: i.options.map((e) => ({ value: e.value, label: e.label })), mode: i.mode ?? "dropdown" } };
    case "duration":
      return { duration: {} };
    case "time":
      return { time: {} };
    case "template":
      return { template: {} };
  }
}
const ut = [
  "ha-selector",
  "ha-switch",
  "ha-button",
  "ha-icon",
  "ha-alert",
  "ha-card",
  "ha-dialog",
  "ha-expansion-panel",
  "ha-service-picker",
  "ha-data-table",
  "ha-list-base",
  "ha-list-item-button",
  "ha-progress-button"
], Gt = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), dt = () => ut.filter((i) => !Gt.has(i)), He = ["ha-spinner", "ha-circular-progress"], Zt = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let Ue;
function ce(i = customElements) {
  const e = [...ut, ...He], t = Object.fromEntries(e.map((s) => [s, i.get(s) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: He.find((s) => t[s]) };
}
const Yt = (i) => dt().every((e) => i.defined[e]) && i.spinner !== void 0, je = (i) => new Promise((e) => setTimeout(e, i));
async function Jt(i) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await i.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function Xt(i, e) {
  const t = ce(i);
  if (Yt(t) || !Zt.some((r) => i.get(r) !== void 0))
    return t;
  const s = dt().filter((r) => !t.defined[r]), n = Promise.all(s.map((r) => i.whenDefined(r)));
  return await Promise.race([n, je(e)]), ce(i).loaded || (await Jt(i), await Promise.race([i.whenDefined("ha-selector"), je(e / 2)])), ce(i);
}
function Qt(i = {}) {
  return Ue ??= Xt(i.registry ?? customElements, i.timeout ?? 1e4), Ue;
}
const es = "vtherm_smartpi", ts = "smartpi", ss = /* @__PURE__ */ new Set(["inactive", "unknown", "unavailable"]);
function is(i) {
  return i?.proportional_function === ts;
}
function k(i) {
  return typeof i == "object" && i !== null && !Array.isArray(i) ? i : void 0;
}
function L(i) {
  return typeof i == "number" && Number.isFinite(i) ? i : void 0;
}
function j(i) {
  return typeof i == "string" && i !== "" ? i : void 0;
}
function ht(i, e) {
  const t = Bt(i, e), s = t.entities.find((r) => r.domain === "sensor" && r.platform === es)?.entityId;
  if (s !== void 0)
    return { climate: t.climate, sensor: s };
  const n = k(i.states[t.climate ?? ""]?.attributes.specific_states);
  return { climate: t.climate, sensor: j(n?.regulation_diagnostics) };
}
function qe(i, e, t) {
  return is(t) && ht(i, e).sensor !== void 0;
}
function ns(i) {
  if (i === void 0 || ss.has(i.state))
    return;
  const e = k(i.attributes.live);
  if (e === void 0)
    return;
  const t = k(e.summary), s = k(e.learning), n = k(e.power), r = k(e.temperature);
  return {
    step: j(t?.step),
    progress: L(t?.step_progress_percent),
    activity: j(t?.activity),
    waitingFor: j(t?.waiting_for),
    stage: j(s?.stage),
    pulsesDone: L(k(s?.start)?.pulses_done),
    powerPercent: L(n?.applied_percent),
    indoor: L(r?.indoor),
    setpoint: L(r?.setpoint)
  };
}
const Y = globalThis, ye = Y.ShadowRoot && (Y.ShadyCSS === void 0 || Y.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, we = /* @__PURE__ */ Symbol(), Ve = /* @__PURE__ */ new WeakMap();
let pt = class {
  constructor(e, t, s) {
    if (this._$cssResult$ = !0, s !== we) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (ye && e === void 0) {
      const s = t !== void 0 && t.length === 1;
      s && (e = Ve.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), s && Ve.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const rs = (i) => new pt(typeof i == "string" ? i : i + "", void 0, we), ie = (i, ...e) => {
  const t = i.length === 1 ? i[0] : e.reduce((s, n, r) => s + ((a) => {
    if (a._$cssResult$ === !0) return a.cssText;
    if (typeof a == "number") return a;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + a + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(n) + i[r + 1], i[0]);
  return new pt(t, i, we);
}, as = (i, e) => {
  if (ye) i.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const s = document.createElement("style"), n = Y.litNonce;
    n !== void 0 && s.setAttribute("nonce", n), s.textContent = t.cssText, i.appendChild(s);
  }
}, We = ye ? (i) => i : (i) => i instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const s of e.cssRules) t += s.cssText;
  return rs(t);
})(i) : i;
const { is: os, defineProperty: ls, getOwnPropertyDescriptor: cs, getOwnPropertyNames: us, getOwnPropertySymbols: ds, getPrototypeOf: hs } = Object, ne = globalThis, Fe = ne.trustedTypes, ps = Fe ? Fe.emptyScript : "", gs = ne.reactiveElementPolyfillSupport, q = (i, e) => i, me = { toAttribute(i, e) {
  switch (e) {
    case Boolean:
      i = i ? ps : null;
      break;
    case Object:
    case Array:
      i = i == null ? i : JSON.stringify(i);
  }
  return i;
}, fromAttribute(i, e) {
  let t = i;
  switch (e) {
    case Boolean:
      t = i !== null;
      break;
    case Number:
      t = i === null ? null : Number(i);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(i);
      } catch {
        t = null;
      }
  }
  return t;
} }, gt = (i, e) => !os(i, e), Be = { attribute: !0, type: String, converter: me, reflect: !1, useDefault: !1, hasChanged: gt };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), ne.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let z = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Be) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const s = /* @__PURE__ */ Symbol(), n = this.getPropertyDescriptor(e, s, t);
      n !== void 0 && ls(this.prototype, e, n);
    }
  }
  static getPropertyDescriptor(e, t, s) {
    const { get: n, set: r } = cs(this.prototype, e) ?? { get() {
      return this[t];
    }, set(a) {
      this[t] = a;
    } };
    return { get: n, set(a) {
      const l = n?.call(this);
      r?.call(this, a), this.requestUpdate(e, l, s);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? Be;
  }
  static _$Ei() {
    if (this.hasOwnProperty(q("elementProperties"))) return;
    const e = hs(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(q("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(q("properties"))) {
      const t = this.properties, s = [...us(t), ...ds(t)];
      for (const n of s) this.createProperty(n, t[n]);
    }
    const e = this[Symbol.metadata];
    if (e !== null) {
      const t = litPropertyMetadata.get(e);
      if (t !== void 0) for (const [s, n] of t) this.elementProperties.set(s, n);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, s] of this.elementProperties) {
      const n = this._$Eu(t, s);
      n !== void 0 && this._$Eh.set(n, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(e) {
    const t = [];
    if (Array.isArray(e)) {
      const s = new Set(e.flat(1 / 0).reverse());
      for (const n of s) t.unshift(We(n));
    } else e !== void 0 && t.push(We(e));
    return t;
  }
  static _$Eu(e, t) {
    const s = t.attribute;
    return s === !1 ? void 0 : typeof s == "string" ? s : typeof e == "string" ? e.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
  }
  addController(e) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
  }
  removeController(e) {
    this._$EO?.delete(e);
  }
  _$E_() {
    const e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
    for (const s of t.keys()) this.hasOwnProperty(s) && (e.set(s, this[s]), delete this[s]);
    e.size > 0 && (this._$Ep = e);
  }
  createRenderRoot() {
    const e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return as(e, this.constructor.elementStyles), e;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
  }
  enableUpdating(e) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((e) => e.hostDisconnected?.());
  }
  attributeChangedCallback(e, t, s) {
    this._$AK(e, s);
  }
  _$ET(e, t) {
    const s = this.constructor.elementProperties.get(e), n = this.constructor._$Eu(e, s);
    if (n !== void 0 && s.reflect === !0) {
      const r = (s.converter?.toAttribute !== void 0 ? s.converter : me).toAttribute(t, s.type);
      this._$Em = e, r == null ? this.removeAttribute(n) : this.setAttribute(n, r), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const s = this.constructor, n = s._$Eh.get(e);
    if (n !== void 0 && this._$Em !== n) {
      const r = s.getPropertyOptions(n), a = typeof r.converter == "function" ? { fromAttribute: r.converter } : r.converter?.fromAttribute !== void 0 ? r.converter : me;
      this._$Em = n;
      const l = a.fromAttribute(t, r.type);
      this[n] = l ?? this._$Ej?.get(n) ?? l, this._$Em = null;
    }
  }
  requestUpdate(e, t, s, n = !1, r) {
    if (e !== void 0) {
      const a = this.constructor;
      if (n === !1 && (r = this[e]), s ??= a.getPropertyOptions(e), !((s.hasChanged ?? gt)(r, t) || s.useDefault && s.reflect && r === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, s)))) return;
      this.C(e, t, s);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(e, t, { useDefault: s, reflect: n, wrapped: r }, a) {
    s && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), r !== !0 || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || s || (t = void 0), this._$AL.set(e, t)), n === !0 && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (t) {
      Promise.reject(t);
    }
    const e = this.scheduleUpdate();
    return e != null && await e, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
        for (const [n, r] of this._$Ep) this[n] = r;
        this._$Ep = void 0;
      }
      const s = this.constructor.elementProperties;
      if (s.size > 0) for (const [n, r] of s) {
        const { wrapped: a } = r, l = this[n];
        a !== !0 || this._$AL.has(n) || l === void 0 || this.C(n, void 0, r, l);
      }
    }
    let e = !1;
    const t = this._$AL;
    try {
      e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((s) => s.hostUpdate?.()), this.update(t)) : this._$EM();
    } catch (s) {
      throw e = !1, this._$EM(), s;
    }
    e && this._$AE(t);
  }
  willUpdate(e) {
  }
  _$AE(e) {
    this._$EO?.forEach((t) => t.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(e) {
    return !0;
  }
  update(e) {
    this._$Eq &&= this._$Eq.forEach((t) => this._$ET(t, this[t])), this._$EM();
  }
  updated(e) {
  }
  firstUpdated(e) {
  }
};
z.elementStyles = [], z.shadowRootOptions = { mode: "open" }, z[q("elementProperties")] = /* @__PURE__ */ new Map(), z[q("finalized")] = /* @__PURE__ */ new Map(), gs?.({ ReactiveElement: z }), (ne.reactiveElementVersions ??= []).push("2.1.2");
const $e = globalThis, Ke = (i) => i, X = $e.trustedTypes, Ge = X ? X.createPolicy("lit-html", { createHTML: (i) => i }) : void 0, mt = "$lit$", $ = `lit$${Math.random().toFixed(9).slice(2)}$`, ft = "?" + $, ms = `<${ft}>`, O = document, W = () => O.createComment(""), F = (i) => i === null || typeof i != "object" && typeof i != "function", Se = Array.isArray, fs = (i) => Se(i) || typeof i?.[Symbol.iterator] == "function", ue = `[ 	
\f\r]`, H = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Ze = /-->/g, Ye = />/g, E = RegExp(`>|${ue}(?:([^\\s"'>=/]+)(${ue}*=${ue}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Je = /'/g, Xe = /"/g, _t = /^(?:script|style|textarea|title)$/i, _s = (i) => (e, ...t) => ({ _$litType$: i, strings: e, values: t }), c = _s(1), N = /* @__PURE__ */ Symbol.for("lit-noChange"), p = /* @__PURE__ */ Symbol.for("lit-nothing"), Qe = /* @__PURE__ */ new WeakMap(), P = O.createTreeWalker(O, 129);
function vt(i, e) {
  if (!Se(i) || !i.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ge !== void 0 ? Ge.createHTML(e) : e;
}
const vs = (i, e) => {
  const t = i.length - 1, s = [];
  let n, r = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", a = H;
  for (let l = 0; l < t; l++) {
    const o = i[l];
    let h, u, g = -1, m = 0;
    for (; m < o.length && (a.lastIndex = m, u = a.exec(o), u !== null); ) m = a.lastIndex, a === H ? u[1] === "!--" ? a = Ze : u[1] !== void 0 ? a = Ye : u[2] !== void 0 ? (_t.test(u[2]) && (n = RegExp("</" + u[2], "g")), a = E) : u[3] !== void 0 && (a = E) : a === E ? u[0] === ">" ? (a = n ?? H, g = -1) : u[1] === void 0 ? g = -2 : (g = a.lastIndex - u[2].length, h = u[1], a = u[3] === void 0 ? E : u[3] === '"' ? Xe : Je) : a === Xe || a === Je ? a = E : a === Ze || a === Ye ? a = H : (a = E, n = void 0);
    const f = a === E && i[l + 1].startsWith("/>") ? " " : "";
    r += a === H ? o + ms : g >= 0 ? (s.push(h), o.slice(0, g) + mt + o.slice(g) + $ + f) : o + $ + (g === -2 ? l : f);
  }
  return [vt(i, r + (i[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), s];
};
class B {
  constructor({ strings: e, _$litType$: t }, s) {
    let n;
    this.parts = [];
    let r = 0, a = 0;
    const l = e.length - 1, o = this.parts, [h, u] = vs(e, t);
    if (this.el = B.createElement(h, s), P.currentNode = this.el.content, t === 2 || t === 3) {
      const g = this.el.content.firstChild;
      g.replaceWith(...g.childNodes);
    }
    for (; (n = P.nextNode()) !== null && o.length < l; ) {
      if (n.nodeType === 1) {
        if (n.hasAttributes()) for (const g of n.getAttributeNames()) if (g.endsWith(mt)) {
          const m = u[a++], f = n.getAttribute(g).split($), y = /([.?@])?(.*)/.exec(m);
          o.push({ type: 1, index: r, name: y[2], strings: f, ctor: y[1] === "." ? ys : y[1] === "?" ? ws : y[1] === "@" ? $s : re }), n.removeAttribute(g);
        } else g.startsWith($) && (o.push({ type: 6, index: r }), n.removeAttribute(g));
        if (_t.test(n.tagName)) {
          const g = n.textContent.split($), m = g.length - 1;
          if (m > 0) {
            n.textContent = X ? X.emptyScript : "";
            for (let f = 0; f < m; f++) n.append(g[f], W()), P.nextNode(), o.push({ type: 2, index: ++r });
            n.append(g[m], W());
          }
        }
      } else if (n.nodeType === 8) if (n.data === ft) o.push({ type: 2, index: r });
      else {
        let g = -1;
        for (; (g = n.data.indexOf($, g + 1)) !== -1; ) o.push({ type: 7, index: r }), g += $.length - 1;
      }
      r++;
    }
  }
  static createElement(e, t) {
    const s = O.createElement("template");
    return s.innerHTML = e, s;
  }
}
function D(i, e, t = i, s) {
  if (e === N) return e;
  let n = s !== void 0 ? t._$Co?.[s] : t._$Cl;
  const r = F(e) ? void 0 : e._$litDirective$;
  return n?.constructor !== r && (n?._$AO?.(!1), r === void 0 ? n = void 0 : (n = new r(i), n._$AT(i, t, s)), s !== void 0 ? (t._$Co ??= [])[s] = n : t._$Cl = n), n !== void 0 && (e = D(i, n._$AS(i, e.values), n, s)), e;
}
class bs {
  constructor(e, t) {
    this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(e) {
    const { el: { content: t }, parts: s } = this._$AD, n = (e?.creationScope ?? O).importNode(t, !0);
    P.currentNode = n;
    let r = P.nextNode(), a = 0, l = 0, o = s[0];
    for (; o !== void 0; ) {
      if (a === o.index) {
        let h;
        o.type === 2 ? h = new K(r, r.nextSibling, this, e) : o.type === 1 ? h = new o.ctor(r, o.name, o.strings, this, e) : o.type === 6 && (h = new Ss(r, this, e)), this._$AV.push(h), o = s[++l];
      }
      a !== o?.index && (r = P.nextNode(), a++);
    }
    return P.currentNode = O, n;
  }
  p(e) {
    let t = 0;
    for (const s of this._$AV) s !== void 0 && (s.strings !== void 0 ? (s._$AI(e, s, t), t += s.strings.length - 2) : s._$AI(e[t])), t++;
  }
}
class K {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, s, n) {
    this.type = 2, this._$AH = p, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = s, this.options = n, this._$Cv = n?.isConnected ?? !0;
  }
  get parentNode() {
    let e = this._$AA.parentNode;
    const t = this._$AM;
    return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(e, t = this) {
    e = D(this, e, t), F(e) ? e === p || e == null || e === "" ? (this._$AH !== p && this._$AR(), this._$AH = p) : e !== this._$AH && e !== N && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : fs(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== p && F(this._$AH) ? this._$AA.nextSibling.data = e : this.T(O.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: s } = e, n = typeof s == "number" ? this._$AC(e) : (s.el === void 0 && (s.el = B.createElement(vt(s.h, s.h[0]), this.options)), s);
    if (this._$AH?._$AD === n) this._$AH.p(t);
    else {
      const r = new bs(n, this), a = r.u(this.options);
      r.p(t), this.T(a), this._$AH = r;
    }
  }
  _$AC(e) {
    let t = Qe.get(e.strings);
    return t === void 0 && Qe.set(e.strings, t = new B(e)), t;
  }
  k(e) {
    Se(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let s, n = 0;
    for (const r of e) n === t.length ? t.push(s = new K(this.O(W()), this.O(W()), this, this.options)) : s = t[n], s._$AI(r), n++;
    n < t.length && (this._$AR(s && s._$AB.nextSibling, n), t.length = n);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const s = Ke(e).nextSibling;
      Ke(e).remove(), e = s;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class re {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, s, n, r) {
    this.type = 1, this._$AH = p, this._$AN = void 0, this.element = e, this.name = t, this._$AM = n, this.options = r, s.length > 2 || s[0] !== "" || s[1] !== "" ? (this._$AH = Array(s.length - 1).fill(new String()), this.strings = s) : this._$AH = p;
  }
  _$AI(e, t = this, s, n) {
    const r = this.strings;
    let a = !1;
    if (r === void 0) e = D(this, e, t, 0), a = !F(e) || e !== this._$AH && e !== N, a && (this._$AH = e);
    else {
      const l = e;
      let o, h;
      for (e = r[0], o = 0; o < r.length - 1; o++) h = D(this, l[s + o], t, o), h === N && (h = this._$AH[o]), a ||= !F(h) || h !== this._$AH[o], h === p ? e = p : e !== p && (e += (h ?? "") + r[o + 1]), this._$AH[o] = h;
    }
    a && !n && this.j(e);
  }
  j(e) {
    e === p ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class ys extends re {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === p ? void 0 : e;
  }
}
class ws extends re {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== p);
  }
}
class $s extends re {
  constructor(e, t, s, n, r) {
    super(e, t, s, n, r), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = D(this, e, t, 0) ?? p) === N) return;
    const s = this._$AH, n = e === p && s !== p || e.capture !== s.capture || e.once !== s.once || e.passive !== s.passive, r = e !== p && (s === p || n);
    n && this.element.removeEventListener(this.name, this, s), r && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class Ss {
  constructor(e, t, s) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = s;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    D(this, e);
  }
}
const xs = $e.litHtmlPolyfillSupport;
xs?.(B, K), ($e.litHtmlVersions ??= []).push("3.3.3");
const As = (i, e, t) => {
  const s = t?.renderBefore ?? e;
  let n = s._$litPart$;
  if (n === void 0) {
    const r = t?.renderBefore ?? null;
    s._$litPart$ = n = new K(e.insertBefore(W(), r), r, void 0, t ?? {});
  }
  return n._$AI(i), n;
};
const xe = globalThis;
class V extends z {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = As(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return N;
  }
}
V._$litElement$ = !0, V.finalized = !0, xe.litElementHydrateSupport?.({ LitElement: V });
const Es = xe.litElementPolyfillSupport;
Es?.({ LitElement: V });
(xe.litElementVersions ??= []).push("4.2.2");
const _ = "—";
function Ae(i) {
  return i.config?.unit_system?.temperature ?? "°C";
}
function ks(i) {
  return i.locale?.language ?? i.language;
}
function ae(i, e, t, s = !1) {
  if (i === void 0 || !Number.isFinite(i))
    return _;
  const n = { minimumFractionDigits: t, maximumFractionDigits: t };
  s && (n.signDisplay = "exceptZero");
  try {
    return new Intl.NumberFormat(ks(e), n).format(i);
  } catch {
    return i.toFixed(t);
  }
}
function bt(i, e) {
  const t = ae(i, e, 0);
  return t === _ ? t : `${t} %`;
}
function et(i, e, t, s = !1) {
  const n = ae(i, e, t, s);
  return n === _ ? n : `${n} ${Ae(e)}`;
}
function Ps(i, e) {
  const t = ae(i === void 0 ? void 0 : Math.abs(i), e, 2);
  return t === _ ? t : `±${t} ${Ae(e)}`;
}
function Os(i, e) {
  return i === void 0 || e === void 0 ? void 0 : i - e;
}
const Is = {
  // Titles of the widgets
  "widget.status.title": "SmartPI",
  "widget.heating.title": "Heating",
  // Steps of the learning
  "step.discovery": "Discovery",
  "step.learning": "Learning",
  "step.ready": "Mastered",
  "step.to_confirm": "Mastered, to confirm",
  "step.current": "current step",
  "stepline.discovery_bootstrap": "SmartPI heats on/off to observe how the room responds.",
  "stepline.discovery_pulses": "SmartPI regulates and sends short heating pulses to measure the room.",
  "stepline.learning": "SmartPI regulates and refines its model of the room with each valid measurement.",
  "stepline.ready": "The room model is reliable; SmartPI monitors it and adjusts it if the room changes.",
  "stepline.to_confirm": "The model is complete; SmartPI still waits for a few consistent measurements to confirm it.",
  "progress.label": "Progress of the step",
  "pulses.done": "Pulses done: {n}",
  // Labels and actions
  "label.right_now": "Right now",
  "label.waiting": "What SmartPI is waiting for",
  "action.resume": "Resume learning",
  "resume.error": "Learning could not be resumed.",
  "status.unavailable": "Diagnostics unavailable",
  "common.unavailable": "unavailable",
  // What SmartPI does now
  "activity.off": "Thermostat off",
  "activity.no_temperature": "Waiting for the room temperature",
  "activity.calibration": "Calibration in progress",
  "activity.measurement": "Measurement pulse in progress",
  "activity.discovery": "On/off heating (discovery)",
  "activity.cut": "Heating cut: the room is above the setpoint",
  "activity.full": "Full power to reach the setpoint",
  "activity.at_setpoint": "At the setpoint, holding",
  "activity.approaching": "Moving toward the setpoint",
  // What the learning waits for
  "wait.paused.title": "Learning paused",
  "wait.paused.hint": "Paused at your request. Regulation goes on with the current model.",
  "wait.disturbance.title": "Disturbance reported",
  "wait.disturbance.hint": "The configured disturbance entity is on: measurements are suspended until it ends.",
  "wait.heating_unavailable.title": "Heating unavailable",
  "wait.heating_unavailable.hint": "The configured entity reports the heating unavailable: measurements resume when it is back.",
  "wait.water_missing.title": "Water temperature missing",
  "wait.water_missing.hint": "The water temperature sensor has no value: check it.",
  "wait.outdoor.title": "No outdoor temperature",
  "wait.outdoor.hint": "Without an outdoor temperature SmartPI cannot measure the heat losses of the room. Check the thermostat's outdoor sensor.",
  "wait.larger_changes.title": "Clearer temperature changes",
  "wait.larger_changes.hint": "The temperature moves too little to measure. Common with a 0.1 °C sensor; nothing to do, measurements will come.",
  "wait.clearer_response.title": "Clearer heating response",
  "wait.clearer_response.hint": "The last pulses gave no usable measurement. SmartPI tries again automatically.",
  "wait.night.title": "A night or a cloudy period",
  "wait.night.hint": "Sunshine distorts the measurements: SmartPI waits for a period without sun.",
  "wait.settling.title": "Room settling",
  "wait.settling.hint": "The room still reacts to a recent change; the next measurement waits until it settles.",
  "wait.confirmation.title": "A confirming measurement",
  "wait.confirmation.hint": "The last measurement differs from the current model; SmartPI waits for a second one to confirm it.",
  "wait.gap.title": "Colder weather",
  "wait.gap.hint": "The indoor-outdoor difference is too small to measure the room's heat losses. Measurements resume in colder weather.",
  "wait.steady_setpoint.title": "A steady setpoint",
  "wait.steady_setpoint.hint": "The setpoint changed during the last measurements; they resume once it stays steady longer.",
  "wait.steady_power.title": "Steady heating",
  "wait.steady_power.hint": "The heating power varied too much during the last measurements.",
  "wait.setpoint_changes.title": "Setpoint changes",
  "wait.setpoint_changes.hint": "The room stays at the setpoint: SmartPI learns mostly when the setpoint goes up or down (schedule).",
  "wait.consistent.title": "Consistent measurements",
  "wait.consistent.hint": "The last measurements differed too much from one another and were set aside.",
  "wait.hotter_water.title": "Hotter heating water",
  "wait.hotter_water.hint": "The heating water was too cold to measure the emitters' power.",
  "wait.next_stop.title": "The next heating stop",
  "wait.next_stop.hint": "Heat losses are measured while the heating is stopped; SmartPI waits for the next stop.",
  // Heating widget
  "heating.power": "Heating power",
  "heating.deviation": "Deviation from setpoint",
  "heating.typical": "Typical deviation (24 h)",
  "heating.overshoot": "Largest overshoot (24 h)",
  "heating.tooltip": "Outside setpoint changes, until the room reaches the new setpoint",
  "heating.none": "none",
  "heating.not_enough": "Not enough settled time yet",
  "heating.after_discovery": "Summary available after the discovery",
  "heating.history_unavailable": "History unavailable",
  // Settings sections of the dashboard (thermostat and defaults)
  "section.title": "SmartPI",
  "section.defaults_title": "SmartPI defaults",
  "settings.section.essential": "Essentials",
  "settings.section.learning_block": "Suspend the learning when…",
  "settings.section.valve": "Valve",
  "settings.section.water": "Hot-water heating",
  "settings.section.advanced": "Advanced settings",
  "settings.section.actions": "Actions",
  "settings.scope.global": "This thermostat uses the SmartPI defaults.",
  "settings.scope.customize": "Customize this thermostat",
  "settings.scope.dedicated": "This thermostat has its own SmartPI settings.",
  "settings.scope.use_defaults": "Use the defaults",
  "settings.scope.confirm": "Its own settings are deleted and the defaults apply; they may differ.",
  "settings.used_by": "Used by {n} thermostat(s)",
  "settings.saving_note": "Saving reloads the thermostat(s) concerned (a few seconds).",
  "settings.unauthorized": "Only an administrator can change these settings.",
  "settings.unavailable": "Settings unavailable",
  "settings.loading": "Loading the settings…",
  "settings.operation_failed": "The operation failed.",
  "settings.retry": "Retry",
  "settings.discard": "Discard",
  "settings.save": "Save",
  "settings.cancel": "Cancel",
  "settings.confirm": "Confirm",
  "settings.action.resume": "Resume the learning",
  "settings.action.calibrate": "Start a calibration",
  "settings.action.reset": "Reset the learning…",
  "settings.action.calibrate_confirm": "SmartPI will run measurement pulses; the room temperature may move a little.",
  "settings.action.reset_confirm": "Everything SmartPI learned about this room is erased and the learning starts again from the beginning. This cannot be undone.",
  "settings.error.invalid_type": "Invalid value",
  "settings.error.out_of_range": "Out of the allowed range",
  "settings.error.unknown_field": "Unknown setting",
  "settings.error.not_available": "Not available for this entry",
  "settings.error.required": "Required",
  "settings.error.valve_min_not_below_knee": "Must be below the knee opening",
  "settings.error.valve_knee_not_below_max": "Must be between the minimum and the maximum opening"
}, Ts = {
  "widget.status.title": "SmartPI",
  "widget.heating.title": "Chauffe",
  "step.discovery": "Découverte",
  "step.learning": "Apprentissage",
  "step.ready": "Maîtrisé",
  "step.to_confirm": "Maîtrisé, à confirmer",
  "step.current": "étape en cours",
  "stepline.discovery_bootstrap": "SmartPI chauffe en tout-ou-rien pour observer comment la pièce réagit.",
  "stepline.discovery_pulses": "SmartPI régule et envoie de courtes impulsions de chauffe pour mesurer la pièce.",
  "stepline.learning": "SmartPI régule et affine son modèle de la pièce à chaque mesure valable.",
  "stepline.ready": "Le modèle de la pièce est fiable ; SmartPI le surveille et l'ajuste si la pièce change.",
  "stepline.to_confirm": "Le modèle est complet ; SmartPI attend encore quelques mesures concordantes pour le confirmer.",
  "progress.label": "Progression de l'étape",
  "pulses.done": "Impulsions faites : {n}",
  "label.right_now": "En ce moment",
  "label.waiting": "Ce que SmartPI attend",
  "action.resume": "Reprendre l'apprentissage",
  "resume.error": "L'apprentissage n'a pas pu être repris.",
  "status.unavailable": "Diagnostics indisponibles",
  "common.unavailable": "indisponible",
  "activity.off": "Thermostat éteint",
  "activity.no_temperature": "En attente de la température de la pièce",
  "activity.calibration": "Calibration en cours",
  "activity.measurement": "Impulsion de mesure en cours",
  "activity.discovery": "Chauffe en tout-ou-rien (découverte)",
  "activity.cut": "Chauffe coupée : la pièce dépasse la consigne",
  "activity.full": "Puissance maximale pour rejoindre la consigne",
  "activity.at_setpoint": "À la consigne, maintien",
  "activity.approaching": "Rejoint la consigne",
  "wait.paused.title": "Apprentissage en pause",
  "wait.paused.hint": "Mis en pause à votre demande. La régulation continue avec le modèle actuel.",
  "wait.disturbance.title": "Perturbation signalée",
  "wait.disturbance.hint": "L'entité de perturbation configurée est active : les mesures sont suspendues jusqu'à sa fin.",
  "wait.heating_unavailable.title": "Chauffage indisponible",
  "wait.heating_unavailable.hint": "L'entité configurée signale le chauffage indisponible : les mesures reprendront à son retour.",
  "wait.water_missing.title": "Température de l'eau manquante",
  "wait.water_missing.hint": "Le capteur de température d'eau n'a pas de valeur : vérifiez-le.",
  "wait.outdoor.title": "Température extérieure absente",
  "wait.outdoor.hint": "Sans température extérieure, SmartPI ne peut pas mesurer les pertes de la pièce. Vérifiez le capteur extérieur du thermostat.",
  "wait.larger_changes.title": "Variations de température plus nettes",
  "wait.larger_changes.hint": "La température bouge trop peu pour mesurer. C'est fréquent avec un capteur au 0,1 °C ; rien à faire, les mesures viendront.",
  "wait.clearer_response.title": "Réponse de chauffe plus nette",
  "wait.clearer_response.hint": "Les dernières impulsions n'ont pas donné de mesure exploitable. SmartPI réessaie automatiquement.",
  "wait.night.title": "Une nuit ou un temps couvert",
  "wait.night.hint": "Le soleil fausse les mesures : SmartPI attend une période sans soleil.",
  "wait.settling.title": "Stabilisation de la pièce",
  "wait.settling.hint": "La pièce réagit encore à un changement récent ; la mesure suivante attend qu'elle se stabilise.",
  "wait.confirmation.title": "Une mesure de confirmation",
  "wait.confirmation.hint": "La dernière mesure s'écarte du modèle actuel ; SmartPI attend une seconde mesure pour la confirmer.",
  "wait.gap.title": "Un temps plus froid",
  "wait.gap.hint": "L'écart entre l'intérieur et l'extérieur est trop faible pour mesurer les pertes de la pièce. Les mesures reprendront par temps plus froid.",
  "wait.steady_setpoint.title": "Une consigne stable",
  "wait.steady_setpoint.hint": "La consigne a changé pendant les dernières mesures ; elles reprendront quand elle restera stable plus longtemps.",
  "wait.steady_power.title": "Une chauffe régulière",
  "wait.steady_power.hint": "La puissance de chauffe a trop varié pendant les dernières mesures.",
  "wait.setpoint_changes.title": "Des changements de consigne",
  "wait.setpoint_changes.hint": "La pièce reste à la consigne : SmartPI apprend surtout lors des montées et baisses de consigne (programmation).",
  "wait.consistent.title": "Des mesures cohérentes",
  "wait.consistent.hint": "Les dernières mesures étaient trop différentes les unes des autres et ont été écartées.",
  "wait.hotter_water.title": "Une eau de chauffage plus chaude",
  "wait.hotter_water.hint": "L'eau du circuit était trop froide pour mesurer la puissance des émetteurs.",
  "wait.next_stop.title": "Le prochain arrêt de chauffe",
  "wait.next_stop.hint": "Les pertes de la pièce se mesurent pendant un arrêt de chauffe ; SmartPI attend le prochain.",
  "heating.power": "Puissance de chauffe",
  "heating.deviation": "Écart à la consigne",
  "heating.typical": "Écart habituel (24 h)",
  "heating.overshoot": "Plus grand dépassement (24 h)",
  "heating.tooltip": "Hors changements de consigne, jusqu'à ce que la pièce atteigne la nouvelle consigne",
  "heating.none": "aucun",
  "heating.not_enough": "Pas encore assez de temps stabilisé",
  "heating.after_discovery": "Bilan disponible après la découverte",
  "heating.history_unavailable": "Historique indisponible",
  "section.title": "SmartPI",
  "section.defaults_title": "SmartPI : réglages par défaut",
  "settings.section.essential": "Essentiel",
  "settings.section.learning_block": "Suspendre l'apprentissage quand…",
  "settings.section.valve": "Vanne",
  "settings.section.water": "Chauffage à eau chaude",
  "settings.section.advanced": "Réglages avancés",
  "settings.section.actions": "Actions",
  "settings.scope.global": "Ce thermostat utilise les réglages SmartPI par défaut.",
  "settings.scope.customize": "Personnaliser ce thermostat",
  "settings.scope.dedicated": "Ce thermostat a ses propres réglages SmartPI.",
  "settings.scope.use_defaults": "Revenir aux réglages par défaut",
  "settings.scope.confirm": "Ses propres réglages sont supprimés et les réglages par défaut s'appliquent ; ils peuvent être différents.",
  "settings.used_by": "Utilisés par {n} thermostat(s)",
  "settings.saving_note": "Enregistrer recharge le ou les thermostats concernés (quelques secondes).",
  "settings.unauthorized": "Seul un administrateur peut modifier ces réglages.",
  "settings.unavailable": "Réglages indisponibles",
  "settings.loading": "Chargement des réglages…",
  "settings.operation_failed": "L'opération a échoué.",
  "settings.retry": "Réessayer",
  "settings.discard": "Annuler",
  "settings.save": "Enregistrer",
  "settings.cancel": "Annuler",
  "settings.confirm": "Confirmer",
  "settings.action.resume": "Reprendre l'apprentissage",
  "settings.action.calibrate": "Lancer une calibration",
  "settings.action.reset": "Réinitialiser l'apprentissage…",
  "settings.action.calibrate_confirm": "SmartPI va faire des impulsions de mesure ; la température de la pièce peut bouger un peu.",
  "settings.action.reset_confirm": "Tout ce que SmartPI a appris sur cette pièce est effacé et l'apprentissage reprend depuis le début. Cette action est irréversible.",
  "settings.error.invalid_type": "Valeur invalide",
  "settings.error.out_of_range": "Hors de la plage autorisée",
  "settings.error.unknown_field": "Réglage inconnu",
  "settings.error.not_available": "Non disponible pour cette entrée",
  "settings.error.required": "Obligatoire",
  "settings.error.valve_min_not_below_knee": "Doit être inférieure à l'ouverture du coude",
  "settings.error.valve_knee_not_below_max": "Doit être entre l'ouverture minimale et maximale"
}, Cs = {
  "widget.status.title": "SmartPI",
  "widget.heating.title": "Heizung",
  "step.discovery": "Erkundung",
  "step.learning": "Lernen",
  "step.ready": "Beherrscht",
  "step.to_confirm": "Beherrscht, zu bestätigen",
  "step.current": "aktueller Schritt",
  "stepline.discovery_bootstrap": "SmartPI heizt im Ein/Aus-Betrieb, um zu beobachten, wie der Raum reagiert.",
  "stepline.discovery_pulses": "SmartPI regelt und sendet kurze Heizimpulse, um den Raum zu vermessen.",
  "stepline.learning": "SmartPI regelt und verfeinert sein Raummodell mit jeder gültigen Messung.",
  "stepline.ready": "Das Raummodell ist zuverlässig; SmartPI überwacht es und passt es an, wenn sich der Raum ändert.",
  "stepline.to_confirm": "Das Modell ist vollständig; SmartPI wartet noch auf einige übereinstimmende Messungen, um es zu bestätigen.",
  "progress.label": "Fortschritt des Schritts",
  "pulses.done": "Durchgeführte Impulse: {n}",
  "label.right_now": "Gerade jetzt",
  "label.waiting": "Worauf SmartPI wartet",
  "action.resume": "Lernen fortsetzen",
  "resume.error": "Das Lernen konnte nicht fortgesetzt werden.",
  "status.unavailable": "Diagnose nicht verfügbar",
  "common.unavailable": "nicht verfügbar",
  "activity.off": "Thermostat aus",
  "activity.no_temperature": "Warten auf die Raumtemperatur",
  "activity.calibration": "Kalibrierung läuft",
  "activity.measurement": "Messimpuls läuft",
  "activity.discovery": "Ein/Aus-Heizen (Erkundung)",
  "activity.cut": "Heizung aus: Raum über dem Sollwert",
  "activity.full": "Volle Leistung, um den Sollwert zu erreichen",
  "activity.at_setpoint": "Am Sollwert, halten",
  "activity.approaching": "Annäherung an den Sollwert",
  "wait.paused.title": "Lernen pausiert",
  "wait.paused.hint": "Auf Ihren Wunsch pausiert. Die Regelung läuft mit dem aktuellen Modell weiter.",
  "wait.disturbance.title": "Störung gemeldet",
  "wait.disturbance.hint": "Die konfigurierte Störungs-Entität ist aktiv: Messungen sind bis zu ihrem Ende ausgesetzt.",
  "wait.heating_unavailable.title": "Heizung nicht verfügbar",
  "wait.heating_unavailable.hint": "Die konfigurierte Entität meldet die Heizung als nicht verfügbar: Messungen werden fortgesetzt, sobald sie zurück ist.",
  "wait.water_missing.title": "Wassertemperatur fehlt",
  "wait.water_missing.hint": "Der Wassertemperatursensor liefert keinen Wert: bitte prüfen.",
  "wait.outdoor.title": "Keine Außentemperatur",
  "wait.outdoor.hint": "Ohne Außentemperatur kann SmartPI die Wärmeverluste des Raums nicht messen. Prüfen Sie den Außensensor des Thermostats.",
  "wait.larger_changes.title": "Deutlichere Temperaturänderungen",
  "wait.larger_changes.hint": "Die Temperatur ändert sich zu wenig für eine Messung. Häufig bei einem 0,1-°C-Sensor; nichts zu tun, die Messungen kommen.",
  "wait.clearer_response.title": "Deutlichere Heizreaktion",
  "wait.clearer_response.hint": "Die letzten Impulse ergaben keine verwertbare Messung. SmartPI versucht es automatisch erneut.",
  "wait.night.title": "Eine Nacht oder bewölktes Wetter",
  "wait.night.hint": "Sonnenschein verfälscht die Messungen: SmartPI wartet auf eine Zeit ohne Sonne.",
  "wait.settling.title": "Raum beruhigt sich",
  "wait.settling.hint": "Der Raum reagiert noch auf eine kürzliche Änderung; die nächste Messung wartet, bis er sich beruhigt.",
  "wait.confirmation.title": "Eine bestätigende Messung",
  "wait.confirmation.hint": "Die letzte Messung weicht vom aktuellen Modell ab; SmartPI wartet auf eine zweite zur Bestätigung.",
  "wait.gap.title": "Kälteres Wetter",
  "wait.gap.hint": "Der Unterschied zwischen innen und außen ist zu klein, um die Wärmeverluste des Raums zu messen. Die Messungen werden bei kälterem Wetter fortgesetzt.",
  "wait.steady_setpoint.title": "Ein stabiler Sollwert",
  "wait.steady_setpoint.hint": "Der Sollwert hat sich während der letzten Messungen geändert; sie werden fortgesetzt, sobald er länger stabil bleibt.",
  "wait.steady_power.title": "Gleichmäßiges Heizen",
  "wait.steady_power.hint": "Die Heizleistung schwankte während der letzten Messungen zu stark.",
  "wait.setpoint_changes.title": "Sollwertänderungen",
  "wait.setpoint_changes.hint": "Der Raum bleibt am Sollwert: SmartPI lernt vor allem, wenn der Sollwert steigt oder sinkt (Zeitplan).",
  "wait.consistent.title": "Übereinstimmende Messungen",
  "wait.consistent.hint": "Die letzten Messungen wichen zu stark voneinander ab und wurden verworfen.",
  "wait.hotter_water.title": "Wärmeres Heizwasser",
  "wait.hotter_water.hint": "Das Heizwasser war zu kalt, um die Leistung der Heizkörper zu messen.",
  "wait.next_stop.title": "Die nächste Heizpause",
  "wait.next_stop.hint": "Wärmeverluste werden bei ausgeschalteter Heizung gemessen; SmartPI wartet auf die nächste Pause.",
  "heating.power": "Heizleistung",
  "heating.deviation": "Abweichung vom Sollwert",
  "heating.typical": "Übliche Abweichung (24 h)",
  "heating.overshoot": "Größte Überschreitung (24 h)",
  "heating.tooltip": "Ohne Sollwertänderungen, bis der Raum den neuen Sollwert erreicht",
  "heating.none": "keine",
  "heating.not_enough": "Noch nicht genug stabile Zeit",
  "heating.after_discovery": "Bilanz nach der Erkundung verfügbar",
  "heating.history_unavailable": "Verlauf nicht verfügbar",
  "section.title": "SmartPI",
  "section.defaults_title": "SmartPI-Standardeinstellungen",
  "settings.section.essential": "Grundlegendes",
  "settings.section.learning_block": "Lernen aussetzen, wenn…",
  "settings.section.valve": "Ventil",
  "settings.section.water": "Warmwasserheizung",
  "settings.section.advanced": "Erweiterte Einstellungen",
  "settings.section.actions": "Aktionen",
  "settings.scope.global": "Dieses Thermostat verwendet die SmartPI-Standardeinstellungen.",
  "settings.scope.customize": "Dieses Thermostat anpassen",
  "settings.scope.dedicated": "Dieses Thermostat hat eigene SmartPI-Einstellungen.",
  "settings.scope.use_defaults": "Standardeinstellungen verwenden",
  "settings.scope.confirm": "Die eigenen Einstellungen werden gelöscht und die Standardeinstellungen gelten; sie können abweichen.",
  "settings.used_by": "Von {n} Thermostat(en) verwendet",
  "settings.saving_note": "Speichern lädt die betroffenen Thermostate neu (einige Sekunden).",
  "settings.unauthorized": "Nur ein Administrator kann diese Einstellungen ändern.",
  "settings.unavailable": "Einstellungen nicht verfügbar",
  "settings.loading": "Einstellungen werden geladen…",
  "settings.operation_failed": "Der Vorgang ist fehlgeschlagen.",
  "settings.retry": "Erneut versuchen",
  "settings.discard": "Verwerfen",
  "settings.save": "Speichern",
  "settings.cancel": "Abbrechen",
  "settings.confirm": "Bestätigen",
  "settings.action.resume": "Lernen fortsetzen",
  "settings.action.calibrate": "Kalibrierung starten",
  "settings.action.reset": "Lernen zurücksetzen…",
  "settings.action.calibrate_confirm": "SmartPI führt Messimpulse durch; die Raumtemperatur kann sich leicht ändern.",
  "settings.action.reset_confirm": "Alles, was SmartPI über diesen Raum gelernt hat, wird gelöscht und das Lernen beginnt von vorn. Dies kann nicht rückgängig gemacht werden.",
  "settings.error.invalid_type": "Ungültiger Wert",
  "settings.error.out_of_range": "Außerhalb des zulässigen Bereichs",
  "settings.error.unknown_field": "Unbekannte Einstellung",
  "settings.error.not_available": "Für diesen Eintrag nicht verfügbar",
  "settings.error.required": "Erforderlich",
  "settings.error.valve_min_not_below_knee": "Muss unter der Knick-Öffnung liegen",
  "settings.error.valve_knee_not_below_max": "Muss zwischen minimaler und maximaler Öffnung liegen"
}, Q = Wt(Is, { fr: Ts, de: Cs }), { t: d } = Q, Ee = ie`
  :host {
    display: block;
    box-sizing: border-box;
    padding: 16px;
    color: var(--primary-text-color);
    min-width: 0;
  }
  h2 {
    font-size: 1rem;
    font-weight: 500;
    margin: 0 0 12px;
  }
  h3 {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin: 12px 0 4px;
  }
  p {
    margin: 0;
  }
  .note {
    color: var(--secondary-text-color);
  }
  .missing {
    color: var(--secondary-text-color);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .bar {
    height: 8px;
    border-radius: 4px;
    background: var(--divider-color);
    overflow: hidden;
  }
  .bar > div {
    height: 100%;
    background: var(--vtherm-accent, var(--primary-color));
  }
  ha-icon {
    --mdc-icon-size: 20px;
    flex: none;
  }
`, Pe = class Pe extends V {
  constructor() {
    super(), this.narrow = !1, this.thermostatId = "", this.language = "";
  }
  connectedCallback() {
    super.connectedCallback(), this._syncLanguage();
  }
  /** The climate entity and the diagnostics sensor, discovered again only when the registries or the thermostat change. */
  get smartPiEntities() {
    const e = this.hass;
    if (e === void 0 || this.thermostatId === "")
      return { climate: void 0, sensor: void 0 };
    const t = this._discovered;
    if (t !== void 0 && t.entities === e.entities && t.devices === e.devices && t.id === this.thermostatId)
      return t.result;
    const s = ht(e, this.thermostatId);
    return this._discovered = { entities: e.entities, devices: e.devices, id: this.thermostatId, result: s }, s;
  }
  /** The state of the climate entity, undefined when it is not found. */
  get climateState() {
    const e = this.smartPiEntities.climate;
    return e === void 0 ? void 0 : this.hass?.states[e];
  }
  /** The published diagnostics, undefined when the sensor is missing, inactive, unavailable or has no `live` attribute. */
  get diagnostics() {
    const e = this.smartPiEntities.sensor;
    return e === void 0 ? void 0 : ns(this.hass?.states[e]);
  }
  _takeSnapshot(e) {
    const { sensor: t, climate: s } = this.smartPiEntities;
    return {
      sensor: t === void 0 ? void 0 : e.states[t],
      climate: s === void 0 ? void 0 : e.states[s],
      unit: Ae(e),
      language: e.language,
      locale: e.locale?.language
    };
  }
  shouldUpdate(e) {
    const t = this.hass, s = e.size === 1 && e.has("hass");
    if (t === void 0)
      return !0;
    const n = this._takeSnapshot(t), r = this._snapshot;
    return this._snapshot = n, !s || r === void 0 ? !0 : r.sensor !== n.sensor || r.climate !== n.climate || r.unit !== n.unit || r.language !== n.language || r.locale !== n.locale;
  }
  updated(e) {
    super.updated(e), e.has("hass") && this._syncLanguage();
  }
  /** Adopt the language of the dashboard, and draw again once its catalog is loaded. */
  _syncLanguage() {
    const e = this.hass?.language;
    e === void 0 || e === Q.language || Q.setLanguage(e).then(() => this.requestUpdate());
  }
  /** A value that may be missing: the dash is hidden from a screen reader, which hears "unavailable" instead. */
  value(e) {
    return e === _ ? c`<span class="missing"><span aria-hidden="true">${_}</span><span class="sr-only">${d("common.unavailable")}</span></span>` : c`${e}`;
  }
  /** The note shown instead of the content when the diagnostics are not available. */
  renderUnavailable(e) {
    return c`<h2>${e}</h2>
      <p class="note" role="status">${d("status.unavailable")}</p>`;
  }
  /** A bar that shows a percentage, or nothing when the value is missing. */
  renderBar(e, t) {
    if (e === void 0)
      return p;
    const s = Math.min(100, Math.max(0, e));
    return c`<div class="bar" role="progressbar" aria-label=${t} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${s}>
      <div style=${`width: ${s}%`}></div>
    </div>`;
  }
};
Pe.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean },
  thermostatId: { type: String },
  // Changes with the language of the user, so that the texts are drawn again.
  language: { type: String }
};
let A = Pe;
const Ms = "I:FREEZE(hvac_off)", zs = /* @__PURE__ */ new Set(["Hysteresis", "Calibration"]), Ns = 0.05, Ds = 3600, yt = 24 * 3600;
function de(i) {
  return typeof i == "number" && Number.isFinite(i) ? i : void 0;
}
function U(i) {
  return typeof i == "object" && i !== null ? i : void 0;
}
function Rs(i) {
  if (!Array.isArray(i))
    return [];
  const e = [];
  for (const t of i) {
    const s = U(t), n = de(s?.lu);
    if (s === void 0 || n === void 0)
      continue;
    const r = U(U(s.a)?.history), a = U(r?.temperature), l = a?.integral_mode, o = U(r?.control)?.phase;
    e.push({
      time: n,
      indoor: de(a?.indoor),
      setpoint: de(a?.setpoint),
      integralMode: typeof l == "string" ? l : void 0,
      phase: typeof o == "string" ? o : void 0
    });
  }
  return e;
}
function Ls(i) {
  return i > 0 ? 1 : i < 0 ? -1 : 0;
}
function Hs(i, e, t) {
  const s = [...i].sort((o, h) => o.time - h.time), n = [];
  let r, a = !1, l;
  return s.forEach((o, h) => {
    const { indoor: u, setpoint: g } = o;
    g !== void 0 && (r !== void 0 && Math.abs(g - r) >= Ns - 1e-9 && (a = !0, l = void 0), r = g);
    let m = !1;
    if (a && u !== void 0 && g !== void 0) {
      const C = Ls(u - g);
      l === void 0 ? (l = C, m = C === 0) : m = C !== l, m && (a = !1);
    }
    const f = Math.max(o.time, e), T = Math.min(s[h + 1]?.time ?? t, t) - f;
    T > 0 && u !== void 0 && g !== void 0 && o.integralMode !== Ms && !(o.phase !== void 0 && zs.has(o.phase)) && !a && n.push({ seconds: T, error: u - g });
  }), n;
}
function Us(i) {
  const e = [...i].sort((n, r) => n.value - r.value), t = e.reduce((n, r) => n + r.seconds, 0);
  if (t <= 0)
    return;
  let s = 0;
  for (const n of e)
    if (s += n.seconds, s >= t / 2)
      return n.value;
  return e[e.length - 1]?.value;
}
function js(i, e) {
  const t = e.start ?? e.end - yt, s = Hs(i, t, e.end), n = s.reduce((o, h) => o + h.seconds, 0);
  if (n < Ds)
    return { keptSeconds: n, enough: !1, typicalDeviation: void 0, largestOvershoot: void 0 };
  const r = e.cool === !0 ? -1 : 1, a = Us(s.map((o) => ({ value: Math.abs(o.error), seconds: o.seconds })));
  let l = Number.NEGATIVE_INFINITY;
  for (const o of s)
    l = Math.max(l, r * o.error);
  return { keptSeconds: n, enough: !0, typicalDeviation: a, largestOvershoot: l };
}
const qs = 300 * 1e3, Vs = 60 * 1e3, Z = /* @__PURE__ */ new Map();
function Ws(i, e, t = Date.now()) {
  const s = Z.get(e);
  if (s !== void 0 && t - s.at < s.ttl)
    return s.result;
  const n = i.callWS({
    type: "history/history_during_period",
    start_time: new Date(t - yt * 1e3).toISOString(),
    end_time: new Date(t).toISOString(),
    entity_ids: [e],
    minimal_response: !1,
    no_attributes: !1
  }).then((a) => Rs(a?.[e])), r = { at: t, ttl: qs, result: n };
  return Z.set(e, r), n.catch(() => {
    Z.get(e) === r && Z.set(e, { at: t, ttl: Vs, result: n });
  }), n;
}
const ee = class ee extends A {
  constructor() {
    super(), this._status = "idle", this._samples = [];
  }
  willUpdate(e) {
    super.willUpdate(e), this._readHistory();
  }
  /** Read the history when the summary is shown, and again when the cached answer is older than a few minutes. */
  _readHistory() {
    const e = this.hass, t = this.smartPiEntities.sensor, s = this.diagnostics;
    if (e === void 0 || t === void 0 || s === void 0 || s.step === "discovery")
      return;
    const n = Ws(e, t);
    n === this._requested && t === this._requestedSensor || (t !== this._requestedSensor && (this._samples = []), this._requested = n, this._requestedSensor = t, this._samples.length === 0 && (this._status = "loading"), n.then(
      (r) => {
        this._requested === n && (this._samples = r, this._status = "ready");
      },
      () => {
        this._requested === n && (this._status = "error");
      }
    ));
  }
  render() {
    const e = this.hass, t = d("widget.heating.title");
    if (e === void 0 || this.thermostatId === "")
      return c``;
    const s = this.diagnostics;
    return s === void 0 ? this.renderUnavailable(t) : c`<h2>${t}</h2>
      ${this._renderPower(s)} ${this._renderDeviation(s)} ${this._renderSummary(s)}`;
  }
  /** The heating power applied, as a bar and a number. */
  _renderPower(e) {
    const t = this.hass;
    return c`<div class="power">
      <div class="row"><span>${d("heating.power")}</span> <strong>${this.value(bt(e.powerPercent, t))}</strong></div>
      ${this.renderBar(e.powerPercent, d("heating.power"))}
    </div>`;
  }
  /** The deviation of the room from the setpoint now. */
  _renderDeviation(e) {
    const t = this.hass, s = et(Os(e.indoor, e.setpoint), t, 1, !0);
    return c`<dl>
      <dt>${d("heating.deviation")}</dt>
      <dd>${this.value(s)}</dd>
    </dl>`;
  }
  /** A hint reached by the keyboard: its text is the accessible name and the tooltip. */
  _renderHint() {
    const e = d("heating.tooltip");
    return c`<span class="info" tabindex="0" role="img" title=${e} aria-label=${e}><ha-icon icon="mdi:information-outline"></ha-icon></span>`;
  }
  /** The summary of the last 24 hours, or the reason why there is none. */
  _renderSummary(e) {
    const t = this.hass;
    if (e.step === "discovery")
      return c`<p class="note">${d("heating.after_discovery")}</p>`;
    if (this._status === "error")
      return c`<p class="note" role="status">${d("heating.history_unavailable")}</p>`;
    if (this._status !== "ready")
      return c`<dl aria-busy="true">
        <dt>${d("heating.typical")}</dt>
        <dd>${this.value(_)}</dd>
        <dt>${d("heating.overshoot")}</dt>
        <dd>${this.value(_)}</dd>
      </dl>`;
    const s = js(this._samples, { end: Date.now() / 1e3, cool: this.climateState?.state === "cool" });
    if (!s.enough)
      return c`<p class="note" role="status">${d("heating.not_enough")}</p>`;
    const n = s.largestOvershoot, r = n === void 0 ? _ : Math.round(n * 10) <= 0 ? d("heating.none") : et(n, t, 1, !0);
    return c`<dl>
      <dt>${d("heating.typical")} ${this._renderHint()}</dt>
      <dd>${this.value(Ps(s.typicalDeviation, t))}</dd>
      <dt>${d("heating.overshoot")} ${this._renderHint()}</dt>
      <dd>${this.value(r)}</dd>
    </dl>`;
  }
};
ee.properties = {
  ...A.properties,
  _status: { state: !0 },
  _samples: { state: !0 }
}, ee.styles = [
  Ee,
  ie`
      dl {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px 12px;
        margin: 0 0 12px;
      }
      dt {
        color: var(--secondary-text-color);
        min-width: 0;
        overflow-wrap: anywhere;
      }
      dd {
        margin: 0;
        text-align: right;
        font-weight: 500;
      }
      .power {
        margin-bottom: 12px;
      }
      .power .bar {
        margin: 4px 0;
      }
      .power .row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
      }
      .power .row span:first-child {
        color: var(--secondary-text-color);
      }
      .info {
        display: inline-flex;
        vertical-align: middle;
        cursor: help;
        color: var(--secondary-text-color);
      }
      .info ha-icon {
        --mdc-icon-size: 16px;
      }
    `
];
let fe = ee;
const I = "vtherm_smartpi";
function Fs(i) {
  if (typeof i == "object" && i !== null && "code" in i) {
    const e = i.code;
    return typeof e == "string" ? e : void 0;
  }
}
function tt(i) {
  if (i instanceof Error)
    return i.message;
  if (typeof i == "object" && i !== null && "message" in i) {
    const e = i.message;
    return typeof e == "string" ? e : "";
  }
  return "";
}
function wt(i) {
  return i === void 0 || i === "" ? {} : { thermostat: i };
}
function Bs(i, e) {
  return i.callWS({ type: `${I}/config/get`, ...wt(e) });
}
function Ks(i, e, t) {
  return i.callWS({ type: `${I}/config/save`, ...wt(e), values: t });
}
function Gs(i, e, t) {
  return i.callWS({ type: `${I}/config/scope`, thermostat: e, scope: t });
}
const he = /* @__PURE__ */ new Map();
async function st(i, e, t) {
  return { ...(await i.callWS({ type: "frontend/get_translations", language: e, category: t, integration: [I] })).resources };
}
function it(i) {
  const e = i.language, t = he.get(e);
  if (t !== void 0)
    return t;
  const s = Promise.all([st(i, e, "options"), st(i, e, "selector")]).then(
    ([n, r]) => ({ resources: { ...n, ...r } }),
    () => (he.delete(e), { resources: {} })
  );
  return he.set(e, s), s;
}
const Zs = ["essential", "learning_block", "valve", "water", "advanced"], nt = {
  essential: "settings.section.essential",
  learning_block: "settings.section.learning_block",
  valve: "settings.section.valve",
  water: "settings.section.water",
  advanced: "settings.section.advanced"
}, Ys = "advanced", Js = ["init", "valve_curve", "water_curve"], Xs = {
  smart_pi_min_valve: "valve_curve",
  smart_pi_knee_valve: "valve_curve",
  smart_pi_max_valve: "valve_curve",
  smart_pi_water_emitter: "water_curve",
  smart_pi_water_use_sensor: "water_curve",
  smart_pi_water_sensor: "water_curve"
}, rt = {
  invalid_type: "settings.error.invalid_type",
  out_of_range: "settings.error.out_of_range",
  unknown_field: "settings.error.unknown_field",
  not_available: "settings.error.not_available",
  required: "settings.error.required",
  valve_min_not_below_knee: "settings.error.valve_min_not_below_knee",
  valve_knee_not_below_max: "settings.error.valve_knee_not_below_max"
};
function Qs(i) {
  const e = /* @__PURE__ */ new Map();
  for (const n of i) {
    const r = e.get(n.section) ?? [];
    r.push(n), e.set(n.section, r);
  }
  const t = Zs;
  return [...t.filter((n) => e.has(n)), ...[...e.keys()].filter((n) => !t.includes(n))].map((n) => ({ section: n, fields: e.get(n) ?? [] }));
}
function at(i, e) {
  return i.visible_when !== void 0 && !e[i.visible_when];
}
function _e(i, e) {
  if (Object.is(i, e))
    return !0;
  if (Array.isArray(i) && Array.isArray(e))
    return i.length === e.length && i.every((t, s) => _e(t, e[s]));
  if (typeof i == "object" && typeof e == "object" && i !== null && e !== null && !Array.isArray(i) && !Array.isArray(e)) {
    const t = i, s = e, n = Object.keys(t);
    return n.length === Object.keys(s).length && n.every((r) => Object.hasOwn(s, r) && _e(t[r], s[r]));
  }
  return !1;
}
function ei(i, e) {
  const t = {};
  for (const [s, n] of Object.entries(e))
    _e(n, i[s]) || (t[s] = n);
  return t;
}
function ti(i, e) {
  if (e == null || e === "")
    return null;
  if (i.kind === "number") {
    const t = typeof e == "string" ? Number(e.trim()) : e;
    return typeof t == "number" && Number.isFinite(t) ? t : null;
  }
  return i.kind === "boolean" ? e === !0 : e;
}
function $t(i, e) {
  return i.unit === "temperature" ? e.config?.unit_system?.temperature : i.unit;
}
const si = 25;
function ii(i, e, t) {
  switch (i.kind) {
    case "number": {
      const s = $t(i, e), n = {
        type: "number",
        key: i.key,
        ...i.min === void 0 ? {} : { min: i.min },
        ...i.max === void 0 ? {} : { max: i.max },
        ...i.step === void 0 ? {} : { step: i.step },
        ...s === void 0 ? {} : { unit: s }
      }, r = G(n);
      return "number" in r && i.step !== void 0 && i.step >= si ? { number: { ...r.number, mode: "slider" } } : r;
    }
    case "select":
      return G({ type: "select", key: i.key, options: (i.options ?? []).map((s) => ({ value: s, label: t(s) })), mode: "dropdown" });
    case "entity":
      return G({
        type: "entity",
        key: i.key,
        ...i.domains === void 0 ? {} : { domains: i.domains },
        ...i.device_class === void 0 ? {} : { device_classes: [i.device_class] }
      });
    default:
      return G({ type: "boolean", key: i.key });
  }
}
function St(i, e, t) {
  const s = Xs[e.key] ?? "init";
  for (const n of [s, ...Js.filter((r) => r !== s)]) {
    const r = i.resources[`component.${I}.options.step.${n}.${t}.${e.key}`];
    if (r !== void 0 && r !== "")
      return r;
  }
}
function ot(i, e) {
  return St(i, e, "data") ?? e.key;
}
function ni(i, e) {
  return St(i, e, "data_description");
}
function lt(i, e, t) {
  return i.resources[`component.${I}.selector.${e.key}.options.${t}`] ?? t;
}
function ri(i, e) {
  return i.resources[`component.${I}.options.error.${e}`];
}
const ai = "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z", oi = "background-color: var(--vtherm-surface, var(--card-background-color)); border: 1px solid var(--vtherm-border, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); max-width: 1240px; display: block", li = "vtherm_smartpi", ci = {
  resume: { service: "set_smartpi_learning", data: { learning_enabled: !0 } },
  calibrate: { service: "force_smartpi_calibration", data: {} },
  reset: { service: "reset_smartpi_learning", data: {} }
};
function v(i) {
  return customElements.get(i) !== void 0;
}
const te = class te extends A {
  constructor() {
    super(), this._request = 0, this._retry = () => {
      this._start(this.thermostatId);
    }, this._discard = () => {
      this._state !== void 0 && (this._adopt(this._state), this._notice = void 0);
    }, this._onSave = async (e) => {
      const t = e.currentTarget;
      if (!this._dirty || this._busy || this._readOnly)
        return;
      const s = typeof t.actionSuccess == "function";
      s && (t.progress = !0);
      const n = await this._save();
      s && (t.progress = !1, n === "success" ? t.actionSuccess?.() : t.actionError?.());
    }, this._customize = () => {
      this._switchTo("dedicated");
    }, this._useDefaults = () => {
      this._ask(d("settings.scope.use_defaults"), d("settings.scope.confirm"), () => this._switchTo("global"));
    }, this._cancelConfirm = () => {
      this._confirm = void 0;
    }, this._acceptConfirm = () => {
      const e = this._confirm;
      this._confirm = void 0, e !== void 0 && e.run();
    }, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._labels = { resources: {} }, this._controls = void 0, this._loadMessage = void 0, this._notice = void 0, this._saving = !1, this._switching = !1, this._running = /* @__PURE__ */ new Set(), this._actionError = void 0, this._confirm = void 0;
  }
  connectedCallback() {
    super.connectedCallback(), Qt().then((e) => {
      this._controls = e;
    });
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------------------------------------------------------
  shouldUpdate(e) {
    const t = super.shouldUpdate(e), s = this._climateObject(), n = s !== this._seenClimate;
    return this._seenClimate = s, t || n;
  }
  willUpdate(e) {
    super.willUpdate(e);
    const t = this.hass;
    if (t !== void 0) {
      if (this._target === void 0 || this._target !== this.thermostatId)
        this._start(this.thermostatId);
      else if (this._labelsLanguage !== t.language) {
        this._labelsLanguage = t.language;
        const s = this._request;
        it(t).then((n) => {
          s === this._request && (this._labels = n);
        });
      }
    }
  }
  /** Read the settings of a target. The answer of an earlier target, that comes late, is ignored. */
  _start(e) {
    const t = this.hass;
    if (t === void 0)
      return;
    const s = ++this._request;
    this._target = e, this._labelsLanguage = t.language, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._loadMessage = void 0, this._notice = void 0, this._actionError = void 0, this._confirm = void 0, Promise.all([Bs(t, e === "" ? void 0 : e), it(t)]).then(
      ([n, r]) => {
        s === this._request && (this._labels = r, this._adopt(n), this._phase = "ready");
      },
      (n) => {
        s === this._request && (this._phase = Fs(n) === "unauthorized" ? "unauthorized" : "error", this._loadMessage = tt(n));
      }
    );
  }
  /** Adopt an answer of the server: it becomes the snapshot and the draft. */
  _adopt(e) {
    this._state = e, this._draft = { ...e.values }, this._errors = {};
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Draft
  // ---------------------------------------------------------------------------------------------------------------------------
  get _changes() {
    return this._state === void 0 ? {} : ei(this._state.values, this._draft);
  }
  get _dirty() {
    return Object.keys(this._changes).length > 0;
  }
  /** The settings of a thermostat that uses the defaults are shown, not edited: customizing it is the way to edit them. */
  get _readOnly() {
    return this._state !== void 0 && this.thermostatId !== "" && this._state.scope === "global";
  }
  get _busy() {
    return this._saving || this._switching;
  }
  _onChange(e, t) {
    t.stopPropagation(), this._setValue(e, t.detail?.value);
  }
  _setValue(e, t) {
    if (this._draft = { ...this._draft, [e.key]: ti(e, t) }, this._errors[e.key] !== void 0) {
      const { [e.key]: s, ...n } = this._errors;
      this._errors = n;
    }
    this._notice = void 0;
  }
  /** Save the keys that changed. A refusal keeps the draft and shows the errors; an answer that saved replaces the snapshot. */
  async _save() {
    const e = this.hass;
    if (e === void 0 || this._state === void 0 || this._busy)
      return "error";
    const t = this._changes;
    if (Object.keys(t).length === 0)
      return "success";
    const s = this._request;
    this._saving = !0, this._notice = void 0;
    try {
      const n = await Ks(e, this.thermostatId === "" ? void 0 : this.thermostatId, t);
      return s !== this._request ? "error" : n.saved === !0 ? (this._adopt(n), "success") : (this._errors = n.errors ?? {}, "error");
    } catch (n) {
      return s === this._request && (this._notice = this._failure(n)), "error";
    } finally {
      this._saving = !1;
    }
  }
  _failure(e) {
    const t = tt(e);
    return t === "" ? d("settings.operation_failed") : `${d("settings.operation_failed")} ${t}`;
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Scope
  // ---------------------------------------------------------------------------------------------------------------------------
  async _switchTo(e) {
    const t = this.hass;
    if (t === void 0 || this.thermostatId === "" || this._switching)
      return;
    const s = this._request;
    this._switching = !0, this._notice = void 0;
    try {
      const n = await Gs(t, this.thermostatId, e);
      s === this._request && this._adopt(n);
    } catch (n) {
      s === this._request && (this._notice = this._failure(n));
    } finally {
      this._switching = !1;
    }
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Actions on the thermostat
  // ---------------------------------------------------------------------------------------------------------------------------
  /** The state object of the climate entity that the server named. */
  _climateObject() {
    const e = this._state?.climate_entity_id;
    return e === void 0 ? void 0 : this.hass?.states[e];
  }
  /** Whether the learning is paused: the only case where it can be resumed. */
  get _paused() {
    return this._climateObject()?.attributes?.specific_states?.smartpi_learning_enabled === !1;
  }
  async _run(e) {
    const t = this.hass, s = this._state?.climate_entity_id;
    if (t === void 0 || s === void 0 || this._running.has(e))
      return;
    const n = ci[e];
    this._running = new Set(this._running).add(e), this._actionError = void 0;
    try {
      await t.callService(li, n.service, { ...n.data, entity_id: s });
    } catch (r) {
      this._actionError = this._failure(r);
    } finally {
      const r = new Set(this._running);
      r.delete(e), this._running = r;
    }
  }
  _ask(e, t, s) {
    if (v("ha-dialog")) {
      this._confirm = { title: e, body: t, run: s };
      return;
    }
    window.confirm(t) && s();
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------------------------------------------------------
  render() {
    return c`<ha-card style=${oi} class=${this.narrow ? "narrow" : ""}>${this._renderBody()}${this._renderConfirm()}</ha-card>`;
  }
  _renderBody() {
    if (this.hass === void 0 || this._phase === "loading" || this._controls === void 0)
      return this._renderLoading();
    if (this._phase === "unauthorized")
      return c`<div class="card-content">${this._alert("warning", d("settings.unauthorized"))}</div>`;
    if (this._phase === "error" || this._state === void 0) {
      const e = this._loadMessage === void 0 || this._loadMessage === "" ? p : c` ${this._loadMessage}`;
      return c`<div class="card-content">${this._alert("error", c`${d("settings.unavailable")}${e}`)}</div>
        <div class="card-actions">${this._button(d("settings.retry"), this._retry, { className: "retry" })}</div>`;
    }
    return this._renderSettings(this._state);
  }
  _renderLoading() {
    const e = d("settings.loading"), t = v("ha-spinner") ? c`<ha-spinner size="small" aria-label=${e}></ha-spinner>` : v("ha-circular-progress") ? c`<ha-circular-progress indeterminate size="small" aria-label=${e}></ha-circular-progress>` : p;
    return c`<div class="card-content"><div class="progress" role="status">${t}<span>${e}</span></div></div>`;
  }
  _renderSettings(e) {
    const t = Qs(e.fields), s = new Set(t.flatMap((n) => n.fields.filter((r) => !at(r, this._draft)).map((r) => r.key)));
    return c`<div class="card-content">
        ${this._renderScope(e)} ${t.map((n) => this._renderSection(n))} ${this._renderGeneralErrors(e, s)}
        ${this._renderActions(e)}
        ${this._notice === void 0 ? p : c`<p class="inline-error" role="alert">${this._notice}</p>`}
        ${this._dirty ? c`<p class="saving-note">${d("settings.saving_note")}</p>` : p}
      </div>
      <div class="card-actions">${this._renderDiscard()} ${this._renderSave()}</div>`;
  }
  /** Where the settings come from, with the switch, for a thermostat; how many thermostats use them, for the defaults. */
  _renderScope(e) {
    if (this.thermostatId === "") {
      const n = e.thermostats_using_defaults;
      return n === void 0 ? p : c`<p class="used-by">${d("settings.used_by", { n })}</p>`;
    }
    const t = e.scope === "global", s = t ? this._button(d("settings.scope.customize"), this._customize, { className: "customize", disabled: this._busy }) : this._button(d("settings.scope.use_defaults"), this._useDefaults, { className: "use-defaults", disabled: this._busy, plain: !0 });
    return c`<div class="scope">
      ${this._alert("info", d(t ? "settings.scope.global" : "settings.scope.dedicated"))}
      <div class="scope-actions">${s}</div>
    </div>`;
  }
  _renderSection(e) {
    const t = e.fields.filter((a) => !at(a, this._draft));
    if (t.length === 0)
      return p;
    const s = Object.hasOwn(nt, e.section) ? d(nt[e.section]) : e.section, n = c`<div class="fields">${t.map((a) => this._renderField(a))}</div>`;
    if (e.section !== Ys)
      return c`<section class="section" data-section=${e.section}><h3>${s}</h3>${n}</section>`;
    const r = t.some((a) => this._errors[a.key] !== void 0);
    return v("ha-expansion-panel") ? c`<ha-expansion-panel class="advanced" data-section=${e.section} outlined .header=${s} .expanded=${r}>${n}</ha-expansion-panel>` : c`<details class="advanced" data-section=${e.section} ?open=${r}><summary>${s}</summary>${n}</details>`;
  }
  _renderField(e) {
    const t = this.hass;
    if (t === void 0)
      return c``;
    const s = this._draft[e.key], n = ot(this._labels, e), r = ni(this._labels, e), a = this._readOnly || this._busy, l = this._errors[e.key], o = l === void 0 ? p : c`<div class="field-error" role="alert">${this._errorText(l)}</div>`;
    if (this._controls?.loaded === !0) {
      const h = ii(e, t, (u) => lt(this._labels, e, u));
      return c`<div class="field" data-key=${e.key}>
        <ha-selector
          .hass=${t}
          .selector=${h}
          .value=${s ?? void 0}
          .label=${n}
          .helper=${r ?? ""}
          .disabled=${a}
          @value-changed=${(u) => this._onChange(e, u)}
        ></ha-selector>
        ${o}
      </div>`;
    }
    return c`<div class="field plain-field" data-key=${e.key}>${this._renderPlain(t, e, s, n, a)}${r === void 0 ? p : c`<span class="help">${r}</span>`}${o}</div>`;
  }
  /** The plain control of a field, for a Home Assistant that does not define `ha-selector`. */
  _renderPlain(e, t, s, n, r) {
    const a = `field-${t.key}`;
    switch (t.kind) {
      case "boolean":
        return c`<label><input type="checkbox" id=${a} .checked=${s === !0} ?disabled=${r} @change=${(l) => this._setValue(t, l.target.checked)} /> ${n}</label>`;
      case "number": {
        const l = $t(t, e);
        return c`<label for=${a}>${n}${l === void 0 ? p : c` (${l})`}</label>
          <input
            type="number"
            id=${a}
            min=${t.min === void 0 ? p : String(t.min)}
            max=${t.max === void 0 ? p : String(t.max)}
            step=${t.step === void 0 ? "any" : String(t.step)}
            .value=${s == null ? "" : String(s)}
            ?disabled=${r}
            @input=${(o) => this._setValue(t, o.target.value)}
          />`;
      }
      case "select":
        return c`<label for=${a}>${n}</label>
          <select id=${a} ?disabled=${r} @change=${(l) => this._setValue(t, l.target.value)}>
            ${(t.options ?? []).map((l) => c`<option value=${l} ?selected=${l === s}>${lt(this._labels, t, l)}</option>`)}
          </select>`;
      default:
        return c`<label for=${a}>${n}</label>
          <input type="text" id=${a} .value=${typeof s == "string" ? s : ""} ?disabled=${r} @change=${(l) => this._setValue(t, l.target.value.trim())} />`;
    }
  }
  /** The text of a code of error: the integration's own when it has one, then the catalog of the plugin, then the code. */
  _errorText(e) {
    const t = ri(this._labels, e);
    return t !== void 0 ? t : Object.hasOwn(rt, e) ? d(rt[e]) : e;
  }
  /** The errors of a refused save that no visible field shows: a hidden field, or a rule about several of them. */
  _renderGeneralErrors(e, t) {
    const s = Object.entries(this._errors).filter(([n]) => !t.has(n));
    return s.length === 0 ? p : c`<div class="general-errors">
      ${s.map(([n, r]) => {
      const a = e.fields.find((o) => o.key === n), l = n === "base" ? "" : `${a === void 0 ? n : ot(this._labels, a)}: `;
      return this._alert("error", `${l}${this._errorText(r)}`);
    })}
    </div>`;
  }
  /** The actions on the thermostat: resume the learning when it is paused, calibrate, reset. */
  _renderActions(e) {
    if (this.thermostatId === "" || e.climate_entity_id === void 0)
      return p;
    const t = this._running, s = this._paused ? this._button(d("settings.action.resume"), () => {
      this._run("resume");
    }, { className: "resume", disabled: t.has("resume"), plain: !0 }) : p, n = this._button(
      d("settings.action.calibrate"),
      () => this._ask(d("settings.action.calibrate"), d("settings.action.calibrate_confirm"), () => this._run("calibrate")),
      { className: "calibrate", disabled: t.has("calibrate"), plain: !0 }
    ), r = this._button(
      d("settings.action.reset"),
      () => this._ask(d("settings.action.reset").replace(/…$/, ""), d("settings.action.reset_confirm"), () => this._run("reset")),
      { className: "reset", disabled: t.has("reset"), plain: !0, danger: !0 }
    );
    return c`<section class="actions-block">
      <h3>${d("settings.section.actions")}</h3>
      <div class="action-buttons">${s}${n}${r}</div>
      ${this._actionError === void 0 ? p : c`<p class="inline-error" role="alert">${this._actionError}</p>`}
    </section>`;
  }
  _renderDiscard() {
    const e = !this._dirty || this._busy;
    if (v("ha-button")) {
      const t = v("ha-svg-icon") ? c`<ha-svg-icon slot="start" .path=${ai}></ha-svg-icon>` : p;
      return c`<ha-button class="discard" appearance="plain" .disabled=${e} @click=${this._discard}>${t}${d("settings.discard")}</ha-button>`;
    }
    return c`<button class="discard" ?disabled=${e} @click=${this._discard}>${d("settings.discard")}</button>`;
  }
  _renderSave() {
    const e = !this._dirty || this._busy || this._readOnly;
    return v("ha-progress-button") ? c`<ha-progress-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${d("settings.save")}</ha-progress-button>` : v("ha-button") ? c`<ha-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${d("settings.save")}</ha-button>` : c`<button class="save" ?disabled=${e} @click=${this._onSave}>${d("settings.save")}</button>`;
  }
  _button(e, t, s) {
    const n = s.disabled === !0;
    return v("ha-button") ? c`<ha-button
        class=${s.className}
        slot=${s.slot ?? p}
        appearance=${s.plain === !0 ? "plain" : "accent"}
        variant=${s.danger === !0 ? "danger" : "brand"}
        .disabled=${n}
        @click=${() => !n && t()}
        >${e}</ha-button
      >` : c`<button class=${s.className} slot=${s.slot ?? p} ?disabled=${n} @click=${() => !n && t()}>${e}</button>`;
  }
  _alert(e, t) {
    return v("ha-alert") ? c`<ha-alert alert-type=${e}>${t}</ha-alert>` : c`<div class="alert ${e}" role=${e === "error" ? "alert" : "status"}>${t}</div>`;
  }
  _renderConfirm() {
    const e = this._confirm;
    if (e === void 0)
      return p;
    const t = c`${this._button(d("settings.cancel"), this._cancelConfirm, { className: "cancel", plain: !0, slot: "secondaryAction" })}${this._button(d("settings.confirm"), this._acceptConfirm, { className: "confirm", slot: "primaryAction" })}`;
    return c`<ha-dialog .open=${!0} header-title=${e.title} .heading=${e.title} @closed=${this._cancelConfirm}>
      <p class="confirm-text">${e.body}</p>
      ${v("ha-dialog-footer") ? c`<ha-dialog-footer slot="footer">${t}</ha-dialog-footer>` : t}
    </ha-dialog>`;
  }
};
te.properties = {
  ...A.properties,
  _phase: { state: !0 },
  _state: { state: !0 },
  _draft: { state: !0 },
  _errors: { state: !0 },
  _labels: { state: !0 },
  _controls: { state: !0 },
  _loadMessage: { state: !0 },
  _notice: { state: !0 },
  _saving: { state: !0 },
  _switching: { state: !0 },
  _running: { state: !0 },
  _actionError: { state: !0 },
  _confirm: { state: !0 }
}, te.styles = [
  Ee,
  ie`
      ha-card {
        display: block;
        max-width: 1240px;
      }
      .card-content {
        padding: 16px;
      }
      .card-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        padding: 8px 16px 16px;
      }
      .progress {
        display: flex;
        align-items: center;
        gap: 12px;
        color: var(--secondary-text-color);
      }
      ha-alert,
      .alert {
        display: block;
        margin-bottom: 12px;
      }
      .alert {
        padding: 8px 12px;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
      }
      .alert.error {
        color: var(--error-color);
        border-color: var(--error-color);
      }
      .scope-actions {
        margin-top: 8px;
      }
      .used-by {
        margin-bottom: 12px;
        color: var(--secondary-text-color);
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
        column-gap: 16px;
        align-items: start;
      }
      .narrow .fields {
        grid-template-columns: minmax(0, 1fr);
      }
      .field {
        margin-bottom: 12px;
        min-width: 0;
      }
      ha-selector {
        display: block;
      }
      .plain-field label {
        display: block;
        margin-bottom: 4px;
      }
      .plain-field input[type="number"],
      .plain-field input[type="text"],
      .plain-field select {
        box-sizing: border-box;
        max-width: 100%;
        font: inherit;
      }
      .help {
        display: block;
        margin-top: 2px;
        font-size: 0.8125rem;
        color: var(--secondary-text-color);
      }
      .field-error {
        margin-top: 4px;
        font-size: 0.875rem;
        color: var(--error-color);
      }
      ha-expansion-panel,
      details.advanced {
        display: block;
        margin: 12px 0;
      }
      details.advanced summary {
        min-height: 48px;
        display: flex;
        align-items: center;
        cursor: pointer;
        font-weight: 500;
      }
      .action-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .inline-error {
        margin-top: 8px;
        font-size: 0.875rem;
        color: var(--error-color);
      }
      .saving-note {
        margin-top: 8px;
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      .overlay {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.4);
      }
    `
];
let ve = te;
const pe = ["discovery", "learning", "ready"], ui = {
  discovery: "step.discovery",
  learning: "step.learning",
  ready: "step.ready"
}, di = {
  discovery: "mdi:magnify",
  learning: "mdi:school-outline",
  ready: "mdi:check-decagram-outline"
}, xt = "measurement pulses", hi = {
  off: { key: "activity.off", icon: "mdi:power" },
  "waiting for the room temperature": { key: "activity.no_temperature", icon: "mdi:thermometer-alert" },
  "calibration pulse": { key: "activity.calibration", icon: "mdi:tune-vertical" },
  "measurement pulse": { key: "activity.measurement", icon: "mdi:pulse" },
  "discovery cycle": { key: "activity.discovery", icon: "mdi:swap-vertical" },
  "power cut": { key: "activity.cut", icon: "mdi:fire-off" },
  "full power": { key: "activity.full", icon: "mdi:fire" },
  "at setpoint": { key: "activity.at_setpoint", icon: "mdi:equal" },
  "approaching setpoint": { key: "activity.approaching", icon: "mdi:trending-up" }
}, pi = "paused", gi = {
  paused: { title: "wait.paused.title", hint: "wait.paused.hint", tone: "warning" },
  disturbance: { title: "wait.disturbance.title", hint: "wait.disturbance.hint", tone: "warning" },
  "heating unavailable": { title: "wait.heating_unavailable.title", hint: "wait.heating_unavailable.hint", tone: "warning" },
  "water temperature missing": { title: "wait.water_missing.title", hint: "wait.water_missing.hint", tone: "warning" },
  "outdoor temperature": { title: "wait.outdoor.title", hint: "wait.outdoor.hint", tone: "warning" },
  "larger temperature changes": { title: "wait.larger_changes.title", hint: "wait.larger_changes.hint", tone: "info" },
  "clearer heating response": { title: "wait.clearer_response.title", hint: "wait.clearer_response.hint", tone: "info" },
  "night or cloudy period": { title: "wait.night.title", hint: "wait.night.hint", tone: "info" },
  "room settling": { title: "wait.settling.title", hint: "wait.settling.hint", tone: "info" },
  "confirming measurement": { title: "wait.confirmation.title", hint: "wait.confirmation.hint", tone: "info" },
  "larger indoor-outdoor difference": { title: "wait.gap.title", hint: "wait.gap.hint", tone: "info" },
  "steady setpoint": { title: "wait.steady_setpoint.title", hint: "wait.steady_setpoint.hint", tone: "info" },
  "steady heating": { title: "wait.steady_power.title", hint: "wait.steady_power.hint", tone: "info" },
  "setpoint changes": { title: "wait.setpoint_changes.title", hint: "wait.setpoint_changes.hint", tone: "info" },
  "consistent measurements": { title: "wait.consistent.title", hint: "wait.consistent.hint", tone: "info" },
  "hotter water": { title: "wait.hotter_water.title", hint: "wait.hotter_water.hint", tone: "info" },
  "next heating stop": { title: "wait.next_stop.title", hint: "wait.next_stop.hint", tone: "info" }
};
function mi(i, e) {
  switch (i) {
    case "discovery":
      return e === xt ? "stepline.discovery_pulses" : "stepline.discovery_bootstrap";
    case "learning":
      return "stepline.learning";
    case "ready":
      return "stepline.ready";
    case "to confirm":
      return "stepline.to_confirm";
    default:
      return;
  }
}
function ct(i, e) {
  return e !== void 0 && Object.hasOwn(i, e) ? i[e] : void 0;
}
const fi = "vtherm_smartpi", _i = "set_smartpi_learning", se = class se extends A {
  constructor() {
    super(), this._resume = async () => {
      const e = this.hass, t = this.smartPiEntities.climate;
      if (!(e === void 0 || t === void 0 || this._resuming)) {
        this._resuming = !0, this._resumeError = void 0;
        try {
          await e.callService(fi, _i, { learning_enabled: !0, entity_id: t });
        } catch (s) {
          const n = s instanceof Error && s.message !== "" ? ` ${s.message}` : "";
          this._resumeError = `${d("resume.error")}${n}`;
        } finally {
          this._resuming = !1;
        }
      }
    }, this._resuming = !1, this._resumeError = void 0;
  }
  render() {
    const e = this.hass, t = d("widget.status.title");
    if (e === void 0 || this.thermostatId === "")
      return c``;
    const s = this.diagnostics;
    return s === void 0 ? this.renderUnavailable(t) : c`<h2>${t}</h2>
      ${this._renderTrack(s)} ${this._renderProgress(s)} ${this._renderLine(s)}
      ${this._renderActivity(s)} ${this._renderWaiting(s)}`;
  }
  /** The three steps, the current one marked by an icon, a bold text and a border (never by color alone). */
  _renderTrack(e) {
    const t = e.step, s = t === "to confirm", n = s ? pe.indexOf("ready") : pe.indexOf(t);
    return c`<ol class="steps">
      ${pe.map((r, a) => {
      const l = a === n, o = l && s, h = d(o ? "step.to_confirm" : ui[r]), u = o ? "mdi:alert-circle-outline" : a < n ? "mdi:check" : di[r];
      return c`<li class="${l ? "current" : ""} ${o ? "warning" : ""}" aria-current=${l ? "step" : p}>
          <ha-icon icon=${u}></ha-icon><span>${h}</span>${l ? c`<span class="sr-only"> (${d("step.current")})</span>` : p}
        </li>`;
    })}
    </ol>`;
  }
  /** The progress of the step, or the pulses done during the measurement pulses. */
  _renderProgress(e) {
    const t = this.hass;
    if (t === void 0)
      return p;
    if (e.step === "discovery" && e.stage === xt) {
      const s = ae(e.pulsesDone, t, 0);
      return c`<div class="progress"><p>${d("pulses.done", { n: s === _ ? _ : s })}</p></div>`;
    }
    return e.progress === void 0 ? p : c`<div class="progress">
      ${this.renderBar(e.progress, d("progress.label"))}
      <p>${bt(e.progress, t)}</p>
    </div>`;
  }
  /** One line that explains the step. */
  _renderLine(e) {
    const t = mi(e.step, e.stage);
    return t !== void 0 ? c`<p class="line">${d(t)}</p>` : e.step === void 0 ? p : c`<p class="line note">${e.step}</p>`;
  }
  /** What SmartPI does now. An unknown code is shown as it is. */
  _renderActivity(e) {
    const t = ct(hi, e.activity), s = e.activity;
    return c`<h3>${d("label.right_now")}</h3>
      <div class="activity ${t === void 0 ? "unknown" : ""}">
        <ha-icon icon=${t?.icon ?? "mdi:help-circle-outline"}></ha-icon>
        <span>${t !== void 0 ? d(t.key) : s !== void 0 ? s : this.value(_)}</span>
      </div>`;
  }
  /** What the learning waits for, only when it waits for something. */
  _renderWaiting(e) {
    const t = e.waitingFor;
    if (t === void 0)
      return p;
    const s = ct(gi, t), n = s?.tone === "warning";
    return c`<div class="waiting ${n ? "warning" : ""}">
      <h3>${d("label.waiting")}</h3>
      <div class="title">
        <ha-icon icon=${n ? "mdi:alert-outline" : "mdi:timer-sand"}></ha-icon>
        <span>${s === void 0 ? t : d(s.title)}</span>
      </div>
      ${s === void 0 ? p : c`<p class="hint">${d(s.hint)}</p>`} ${t === pi ? this._renderResume() : p}
    </div>`;
  }
  /** The button that resumes a paused learning, with the error of a failed call. */
  _renderResume() {
    return this.smartPiEntities.climate === void 0 ? p : c`<button type="button" ?disabled=${this._resuming} @click=${this._resume}>${d("action.resume")}</button>
      ${this._resumeError === void 0 ? p : c`<p class="error" role="alert">${this._resumeError}</p>`}`;
  }
};
se.properties = {
  ...A.properties,
  _resuming: { state: !0 },
  _resumeError: { state: !0 }
}, se.styles = [
  Ee,
  ie`
      ol.steps {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        list-style: none;
        margin: 0 0 12px;
        padding: 0;
      }
      ol.steps li {
        flex: 1 1 90px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        color: var(--secondary-text-color);
        font-size: 0.875rem;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      ol.steps li.current {
        color: var(--primary-text-color);
        font-weight: 600;
        border-color: var(--vtherm-accent, var(--primary-color));
        border-width: 2px;
      }
      ol.steps li.current.warning {
        border-color: var(--warning-color);
      }
      ol.steps li.current.warning ha-icon {
        color: var(--warning-color);
      }
      .progress {
        margin-bottom: 12px;
      }
      .progress .bar {
        margin-bottom: 4px;
      }
      .progress p {
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      .line {
        margin-bottom: 12px;
      }
      .activity {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .activity.unknown {
        color: var(--secondary-text-color);
      }
      .waiting {
        margin-top: 12px;
        padding: 8px 12px;
        border-left: 4px solid var(--vtherm-accent, var(--primary-color));
        background: var(--secondary-background-color);
        border-radius: 4px;
      }
      .waiting.warning {
        border-left-color: var(--warning-color);
      }
      .waiting .title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
      .waiting.warning .title ha-icon {
        color: var(--warning-color);
      }
      .waiting .hint {
        margin-top: 4px;
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      button {
        margin-top: 8px;
        padding: 6px 12px;
        font: inherit;
        color: var(--text-primary-color);
        background: var(--vtherm-accent, var(--primary-color));
        border: none;
        border-radius: 8px;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .error {
        margin-top: 8px;
        color: var(--error-color);
        font-size: 0.875rem;
      }
    `
];
let be = se;
const M = "vtherm_smartpi";
function ke(i, e) {
  customElements.get(i) === void 0 && customElements.define(i, e);
}
ke("vtherm-smartpi-status-widget", be);
ke("vtherm-smartpi-heating-widget", fe);
ke("vtherm-smartpi-settings", ve);
Ut({
  id: M,
  translations: Q,
  contributions: {
    thermostat_config: [
      {
        id: `${M}.tab.main`,
        title: "section.title",
        icon: "mdi:brain",
        group: De.settings,
        component: "vtherm-smartpi-settings",
        placement: { after: "core_tpi.tab.main" },
        // The section writes by itself, through the commands of the integration: it draws its own Discard and Save.
        save_actions: "component",
        visible: ({ values: i }) => i.proportional_function === "smartpi"
      }
    ],
    general_config: [
      {
        id: `${M}.general.main`,
        title: "section.defaults_title",
        icon: "mdi:brain",
        group: De.settings,
        component: "vtherm-smartpi-settings",
        placement: { after: "core_tpi.general.main" },
        save_actions: "component"
      }
    ],
    thermostat_widget: [
      {
        id: `${M}.widget.status`,
        component: "vtherm-smartpi-status-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: "core.widget.alerts" },
        visible: ({ hass: i, thermostatId: e, values: t }) => qe(i, e, t)
      },
      {
        id: `${M}.widget.heating`,
        component: "vtherm-smartpi-heating-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: `${M}.widget.status` },
        visible: ({ hass: i, thermostatId: e, values: t }) => qe(i, e, t)
      }
    ]
  }
});
export {
  M as PLUGIN_ID
};
