const _t = globalThis, Pi = _t.ShadowRoot && (_t.ShadyCSS === void 0 || _t.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Ai = /* @__PURE__ */ Symbol(), Ji = /* @__PURE__ */ new WeakMap();
let wn = class {
  constructor(e, t, r) {
    if (this._$cssResult$ = !0, r !== Ai) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (Pi && e === void 0) {
      const r = t !== void 0 && t.length === 1;
      r && (e = Ji.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), r && Ji.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const Rs = (i) => new wn(typeof i == "string" ? i : i + "", void 0, Ai), ke = (i, ...e) => {
  const t = i.length === 1 ? i[0] : e.reduce((r, n, s) => r + ((a) => {
    if (a._$cssResult$ === !0) return a.cssText;
    if (typeof a == "number") return a;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + a + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(n) + i[s + 1], i[0]);
  return new wn(t, i, Ai);
}, Os = (i, e) => {
  if (Pi) i.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const r = document.createElement("style"), n = _t.litNonce;
    n !== void 0 && r.setAttribute("nonce", n), r.textContent = t.cssText, i.appendChild(r);
  }
}, Qi = Pi ? (i) => i : (i) => i instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const r of e.cssRules) t += r.cssText;
  return Rs(t);
})(i) : i;
const { is: Ls, defineProperty: zs, getOwnPropertyDescriptor: Hs, getOwnPropertyNames: Ns, getOwnPropertySymbols: Fs, getPrototypeOf: Bs } = Object, Rt = globalThis, er = Rt.trustedTypes, qs = er ? er.emptyScript : "", js = Rt.reactiveElementPolyfillSupport, et = (i, e) => i, vt = { toAttribute(i, e) {
  switch (e) {
    case Boolean:
      i = i ? qs : null;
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
} }, Ii = (i, e) => !Ls(i, e), tr = { attribute: !0, type: String, converter: vt, reflect: !1, useDefault: !1, hasChanged: Ii };
Symbol.metadata ??= /* @__PURE__ */ Symbol("metadata"), Rt.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let Ce = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = tr) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const r = /* @__PURE__ */ Symbol(), n = this.getPropertyDescriptor(e, r, t);
      n !== void 0 && zs(this.prototype, e, n);
    }
  }
  static getPropertyDescriptor(e, t, r) {
    const { get: n, set: s } = Hs(this.prototype, e) ?? { get() {
      return this[t];
    }, set(a) {
      this[t] = a;
    } };
    return { get: n, set(a) {
      const o = n?.call(this);
      s?.call(this, a), this.requestUpdate(e, o, r);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? tr;
  }
  static _$Ei() {
    if (this.hasOwnProperty(et("elementProperties"))) return;
    const e = Bs(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(et("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(et("properties"))) {
      const t = this.properties, r = [...Ns(t), ...Fs(t)];
      for (const n of r) this.createProperty(n, t[n]);
    }
    const e = this[Symbol.metadata];
    if (e !== null) {
      const t = litPropertyMetadata.get(e);
      if (t !== void 0) for (const [r, n] of t) this.elementProperties.set(r, n);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, r] of this.elementProperties) {
      const n = this._$Eu(t, r);
      n !== void 0 && this._$Eh.set(n, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(e) {
    const t = [];
    if (Array.isArray(e)) {
      const r = new Set(e.flat(1 / 0).reverse());
      for (const n of r) t.unshift(Qi(n));
    } else e !== void 0 && t.push(Qi(e));
    return t;
  }
  static _$Eu(e, t) {
    const r = t.attribute;
    return r === !1 ? void 0 : typeof r == "string" ? r : typeof e == "string" ? e.toLowerCase() : void 0;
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
    for (const r of t.keys()) this.hasOwnProperty(r) && (e.set(r, this[r]), delete this[r]);
    e.size > 0 && (this._$Ep = e);
  }
  createRenderRoot() {
    const e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return Os(e, this.constructor.elementStyles), e;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
  }
  enableUpdating(e) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((e) => e.hostDisconnected?.());
  }
  attributeChangedCallback(e, t, r) {
    this._$AK(e, r);
  }
  _$ET(e, t) {
    const r = this.constructor.elementProperties.get(e), n = this.constructor._$Eu(e, r);
    if (n !== void 0 && r.reflect === !0) {
      const s = (r.converter?.toAttribute !== void 0 ? r.converter : vt).toAttribute(t, r.type);
      this._$Em = e, s == null ? this.removeAttribute(n) : this.setAttribute(n, s), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const r = this.constructor, n = r._$Eh.get(e);
    if (n !== void 0 && this._$Em !== n) {
      const s = r.getPropertyOptions(n), a = typeof s.converter == "function" ? { fromAttribute: s.converter } : s.converter?.fromAttribute !== void 0 ? s.converter : vt;
      this._$Em = n;
      const o = a.fromAttribute(t, s.type);
      this[n] = o ?? this._$Ej?.get(n) ?? o, this._$Em = null;
    }
  }
  requestUpdate(e, t, r, n = !1, s) {
    if (e !== void 0) {
      const a = this.constructor;
      if (n === !1 && (s = this[e]), r ??= a.getPropertyOptions(e), !((r.hasChanged ?? Ii)(s, t) || r.useDefault && r.reflect && s === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, r)))) return;
      this.C(e, t, r);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(e, t, { useDefault: r, reflect: n, wrapped: s }, a) {
    r && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), s !== !0 || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || r || (t = void 0), this._$AL.set(e, t)), n === !0 && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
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
        for (const [n, s] of this._$Ep) this[n] = s;
        this._$Ep = void 0;
      }
      const r = this.constructor.elementProperties;
      if (r.size > 0) for (const [n, s] of r) {
        const { wrapped: a } = s, o = this[n];
        a !== !0 || this._$AL.has(n) || o === void 0 || this.C(n, void 0, s, o);
      }
    }
    let e = !1;
    const t = this._$AL;
    try {
      e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((r) => r.hostUpdate?.()), this.update(t)) : this._$EM();
    } catch (r) {
      throw e = !1, this._$EM(), r;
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
Ce.elementStyles = [], Ce.shadowRootOptions = { mode: "open" }, Ce[et("elementProperties")] = /* @__PURE__ */ new Map(), Ce[et("finalized")] = /* @__PURE__ */ new Map(), js?.({ ReactiveElement: Ce }), (Rt.reactiveElementVersions ??= []).push("2.1.2");
const Ci = globalThis, ir = (i) => i, bt = Ci.trustedTypes, rr = bt ? bt.createPolicy("lit-html", { createHTML: (i) => i }) : void 0, xn = "$lit$", le = `lit$${Math.random().toFixed(9).slice(2)}$`, Sn = "?" + le, Us = `<${Sn}>`, xe = document, it = () => xe.createComment(""), rt = (i) => i === null || typeof i != "object" && typeof i != "function", Di = Array.isArray, Gs = (i) => Di(i) || typeof i?.[Symbol.iterator] == "function", Ut = `[ 	
\f\r]`, Ke = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, nr = /-->/g, sr = />/g, ge = RegExp(`>|${Ut}(?:([^\\s"'>=/]+)(${Ut}*=${Ut}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), ar = /'/g, or = /"/g, $n = /^(?:script|style|textarea|title)$/i, kn = (i) => (e, ...t) => ({ _$litType$: i, strings: e, values: t }), g = kn(1), F = kn(2), Be = /* @__PURE__ */ Symbol.for("lit-noChange"), f = /* @__PURE__ */ Symbol.for("lit-nothing"), lr = /* @__PURE__ */ new WeakMap(), ve = xe.createTreeWalker(xe, 129);
function Mn(i, e) {
  if (!Di(i) || !i.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return rr !== void 0 ? rr.createHTML(e) : e;
}
const Ws = (i, e) => {
  const t = i.length - 1, r = [];
  let n, s = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", a = Ke;
  for (let o = 0; o < t; o++) {
    const l = i[o];
    let c, d, h = -1, p = 0;
    for (; p < l.length && (a.lastIndex = p, d = a.exec(l), d !== null); ) p = a.lastIndex, a === Ke ? d[1] === "!--" ? a = nr : d[1] !== void 0 ? a = sr : d[2] !== void 0 ? ($n.test(d[2]) && (n = RegExp("</" + d[2], "g")), a = ge) : d[3] !== void 0 && (a = ge) : a === ge ? d[0] === ">" ? (a = n ?? Ke, h = -1) : d[1] === void 0 ? h = -2 : (h = a.lastIndex - d[2].length, c = d[1], a = d[3] === void 0 ? ge : d[3] === '"' ? or : ar) : a === or || a === ar ? a = ge : a === nr || a === sr ? a = Ke : (a = ge, n = void 0);
    const u = a === ge && i[o + 1].startsWith("/>") ? " " : "";
    s += a === Ke ? l + Us : h >= 0 ? (r.push(c), l.slice(0, h) + xn + l.slice(h) + le + u) : l + le + (h === -2 ? o : u);
  }
  return [Mn(i, s + (i[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), r];
};
let pi = class Tn {
  constructor({ strings: e, _$litType$: t }, r) {
    let n;
    this.parts = [];
    let s = 0, a = 0;
    const o = e.length - 1, l = this.parts, [c, d] = Ws(e, t);
    if (this.el = Tn.createElement(c, r), ve.currentNode = this.el.content, t === 2 || t === 3) {
      const h = this.el.content.firstChild;
      h.replaceWith(...h.childNodes);
    }
    for (; (n = ve.nextNode()) !== null && l.length < o; ) {
      if (n.nodeType === 1) {
        if (n.hasAttributes()) for (const h of n.getAttributeNames()) if (h.endsWith(xn)) {
          const p = d[a++], u = n.getAttribute(h).split(le), m = /([.?@])?(.*)/.exec(p);
          l.push({ type: 1, index: s, name: m[2], strings: u, ctor: m[1] === "." ? Vs : m[1] === "?" ? Xs : m[1] === "@" ? Ys : Ot }), n.removeAttribute(h);
        } else h.startsWith(le) && (l.push({ type: 6, index: s }), n.removeAttribute(h));
        if ($n.test(n.tagName)) {
          const h = n.textContent.split(le), p = h.length - 1;
          if (p > 0) {
            n.textContent = bt ? bt.emptyScript : "";
            for (let u = 0; u < p; u++) n.append(h[u], it()), ve.nextNode(), l.push({ type: 2, index: ++s });
            n.append(h[p], it());
          }
        }
      } else if (n.nodeType === 8) if (n.data === Sn) l.push({ type: 2, index: s });
      else {
        let h = -1;
        for (; (h = n.data.indexOf(le, h + 1)) !== -1; ) l.push({ type: 7, index: s }), h += le.length - 1;
      }
      s++;
    }
  }
  static createElement(e, t) {
    const r = xe.createElement("template");
    return r.innerHTML = e, r;
  }
};
function qe(i, e, t = i, r) {
  if (e === Be) return e;
  let n = r !== void 0 ? t._$Co?.[r] : t._$Cl;
  const s = rt(e) ? void 0 : e._$litDirective$;
  return n?.constructor !== s && (n?._$AO?.(!1), s === void 0 ? n = void 0 : (n = new s(i), n._$AT(i, t, r)), r !== void 0 ? (t._$Co ??= [])[r] = n : t._$Cl = n), n !== void 0 && (e = qe(i, n._$AS(i, e.values), n, r)), e;
}
let Ks = class {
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
    const { el: { content: t }, parts: r } = this._$AD, n = (e?.creationScope ?? xe).importNode(t, !0);
    ve.currentNode = n;
    let s = ve.nextNode(), a = 0, o = 0, l = r[0];
    for (; l !== void 0; ) {
      if (a === l.index) {
        let c;
        l.type === 2 ? c = new Ri(s, s.nextSibling, this, e) : l.type === 1 ? c = new l.ctor(s, l.name, l.strings, this, e) : l.type === 6 && (c = new Zs(s, this, e)), this._$AV.push(c), l = r[++o];
      }
      a !== l?.index && (s = ve.nextNode(), a++);
    }
    return ve.currentNode = xe, n;
  }
  p(e) {
    let t = 0;
    for (const r of this._$AV) r !== void 0 && (r.strings !== void 0 ? (r._$AI(e, r, t), t += r.strings.length - 2) : r._$AI(e[t])), t++;
  }
}, Ri = class En {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, r, n) {
    this.type = 2, this._$AH = f, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = r, this.options = n, this._$Cv = n?.isConnected ?? !0;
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
    e = qe(this, e, t), rt(e) ? e === f || e == null || e === "" ? (this._$AH !== f && this._$AR(), this._$AH = f) : e !== this._$AH && e !== Be && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : Gs(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== f && rt(this._$AH) ? this._$AA.nextSibling.data = e : this.T(xe.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: r } = e, n = typeof r == "number" ? this._$AC(e) : (r.el === void 0 && (r.el = pi.createElement(Mn(r.h, r.h[0]), this.options)), r);
    if (this._$AH?._$AD === n) this._$AH.p(t);
    else {
      const s = new Ks(n, this), a = s.u(this.options);
      s.p(t), this.T(a), this._$AH = s;
    }
  }
  _$AC(e) {
    let t = lr.get(e.strings);
    return t === void 0 && lr.set(e.strings, t = new pi(e)), t;
  }
  k(e) {
    Di(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let r, n = 0;
    for (const s of e) n === t.length ? t.push(r = new En(this.O(it()), this.O(it()), this, this.options)) : r = t[n], r._$AI(s), n++;
    n < t.length && (this._$AR(r && r._$AB.nextSibling, n), t.length = n);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const r = ir(e).nextSibling;
      ir(e).remove(), e = r;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}, Ot = class {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, r, n, s) {
    this.type = 1, this._$AH = f, this._$AN = void 0, this.element = e, this.name = t, this._$AM = n, this.options = s, r.length > 2 || r[0] !== "" || r[1] !== "" ? (this._$AH = Array(r.length - 1).fill(new String()), this.strings = r) : this._$AH = f;
  }
  _$AI(e, t = this, r, n) {
    const s = this.strings;
    let a = !1;
    if (s === void 0) e = qe(this, e, t, 0), a = !rt(e) || e !== this._$AH && e !== Be, a && (this._$AH = e);
    else {
      const o = e;
      let l, c;
      for (e = s[0], l = 0; l < s.length - 1; l++) c = qe(this, o[r + l], t, l), c === Be && (c = this._$AH[l]), a ||= !rt(c) || c !== this._$AH[l], c === f ? e = f : e !== f && (e += (c ?? "") + s[l + 1]), this._$AH[l] = c;
    }
    a && !n && this.j(e);
  }
  j(e) {
    e === f ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}, Vs = class extends Ot {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === f ? void 0 : e;
  }
}, Xs = class extends Ot {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== f);
  }
}, Ys = class extends Ot {
  constructor(e, t, r, n, s) {
    super(e, t, r, n, s), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = qe(this, e, t, 0) ?? f) === Be) return;
    const r = this._$AH, n = e === f && r !== f || e.capture !== r.capture || e.once !== r.once || e.passive !== r.passive, s = e !== f && (r === f || n);
    n && this.element.removeEventListener(this.name, this, r), s && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}, Zs = class {
  constructor(e, t, r) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = r;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    qe(this, e);
  }
};
const Js = Ci.litHtmlPolyfillSupport;
Js?.(pi, Ri), (Ci.litHtmlVersions ??= []).push("3.3.3");
const Qs = (i, e, t) => {
  const r = t?.renderBefore ?? e;
  let n = r._$litPart$;
  if (n === void 0) {
    const s = t?.renderBefore ?? null;
    r._$litPart$ = n = new Ri(e.insertBefore(it(), s), s, void 0, t ?? {});
  }
  return n._$AI(i), n;
};
const Oi = globalThis;
class we extends Ce {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Qs(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return Be;
  }
}
we._$litElement$ = !0, we.finalized = !0, Oi.litElementHydrateSupport?.({ LitElement: we });
const ea = Oi.litElementPolyfillSupport;
ea?.({ LitElement: we });
(Oi.litElementVersions ??= []).push("4.2.2");
const ta = { attribute: !0, type: String, converter: vt, reflect: !1, hasChanged: Ii }, ia = (i = ta, e, t) => {
  const { kind: r, metadata: n } = t;
  let s = globalThis.litPropertyMetadata.get(n);
  if (s === void 0 && globalThis.litPropertyMetadata.set(n, s = /* @__PURE__ */ new Map()), r === "setter" && ((i = Object.create(i)).wrapped = !0), s.set(t.name, i), r === "accessor") {
    const { name: a } = t;
    return { set(o) {
      const l = e.get.call(this);
      e.set.call(this, o), this.requestUpdate(a, l, i, !0, o);
    }, init(o) {
      return o !== void 0 && this.C(a, void 0, i, o), o;
    } };
  }
  if (r === "setter") {
    const { name: a } = t;
    return function(o) {
      const l = this[a];
      e.call(this, o), this.requestUpdate(a, l, i, !0, o);
    };
  }
  throw Error("Unsupported decorator location: " + r);
};
function k(i) {
  return (e, t) => typeof t == "object" ? ia(i, e, t) : ((r, n, s) => {
    const a = n.hasOwnProperty(s);
    return n.constructor.createProperty(s, r), a ? Object.getOwnPropertyDescriptor(n, s) : void 0;
  })(i, e, t);
}
function S(i) {
  return k({ ...i, state: !0, attribute: !1 });
}
const ra = 1e4;
class wt extends Error {
  result;
  cause;
  constructor(e, t) {
    super(e.missing.length > 0 ? `Unable to load Home Assistant components: ${e.missing.join(", ")}` : "Unable to load Home Assistant components"), this.name = "HaComponentsLoadError", this.result = aa(e), this.cause = t;
  }
}
const na = [
  "ha-form",
  "ha-icon",
  "ha-icon-button",
  "ha-selector",
  "ha-input",
  "ha-entity-picker",
  "ha-select",
  "ha-dialog",
  "ha-sortable",
  "ha-svg-icon",
  "ha-alert",
  "ha-button"
], sa = {
  "ha-target-picker": ["history"],
  "ha-date-range-picker": ["history"],
  "ha-time-input": ["history"],
  "ha-textarea": ["history"],
  "ha-country-picker": ["config-general"],
  "ha-currency-picker": ["config-general"],
  "ha-language-picker": ["config-general"],
  "ha-timezone-picker": ["config-general"],
  "ha-map": ["config-general"],
  "ha-entity-marker": ["config-general"],
  "ha-select-box": ["config-general"],
  "ha-label-picker": ["config-labels"],
  "ha-media-player-picker": ["media-browser"],
  "ha-tts-voice-picker": ["media-browser"],
  "ha-media-player-browse": ["media-browser"],
  "ha-media-browser-thumbnail": ["media-browser"],
  "ha-media-manage-button": ["media-browser"],
  "ha-browse-media-manual": ["media-browser"],
  "ha-browse-media-tts": ["media-browser"]
};
const De = /* @__PURE__ */ new Map();
let Ve;
function aa(i) {
  return {
    requested: [...i.requested],
    alreadyDefined: [...i.alreadyDefined],
    loaded: [...i.loaded],
    missing: [...i.missing],
    attemptedStrategies: [...i.attemptedStrategies]
  };
}
function oa(i) {
  const e = i ?? na, t = /* @__PURE__ */ new Set();
  for (const r of e) {
    const n = r.trim();
    n && t.add(n);
  }
  return [...t];
}
function la(i) {
  return ra;
}
function ca(i) {
  return "targeted";
}
function ie(i, e) {
  const t = new Error(i);
  return e !== void 0 && (t.cause = e), t;
}
function xt(i, e, t) {
  let r;
  const n = Promise.resolve(i).catch((a) => {
    throw ie(`Failed while ${t}`, a);
  }), s = new Promise((a, o) => {
    r = setTimeout(() => {
      o(ie(`Timed out while ${t}`));
    }, e);
  });
  return Promise.race([n, s]).finally(() => {
    r !== void 0 && clearTimeout(r);
  });
}
function Pn() {
  return typeof window < "u" && typeof document < "u" && An();
}
function An() {
  return typeof customElements < "u" && customElements !== null && typeof customElements.get == "function" && typeof customElements.whenDefined == "function";
}
function gi(i) {
  return customElements.get(i) !== void 0;
}
function Li(i) {
  return sa[i] ?? ["config-automation"];
}
function da(i) {
  const e = /* @__PURE__ */ new Set();
  for (const t of i)
    for (const r of Li(t))
      e.add(r);
  return [...e];
}
function In(i, e, t) {
  const r = i?.routes?.[e]?.load;
  if (typeof r != "function")
    throw ie(`No load() route for ${e} in ${t}`);
  return r;
}
async function zi(i, e, t) {
  if (!Pn())
    throw ie("A DOM environment is required to load Home Assistant components");
  await xt(customElements.whenDefined("partial-panel-resolver"), t, "waiting for partial-panel-resolver");
  const r = document.createElement("partial-panel-resolver");
  if (!r)
    throw ie("Failed to create partial-panel-resolver");
  const n = {
    [e]: {
      url_path: e,
      component_name: i
    }
  };
  let s;
  if (typeof r._getRoutes == "function")
    s = r._getRoutes(n);
  else if (typeof r._updateRoutes == "function") {
    r.hass = { panels: n };
    const o = r._updateRoutes();
    o !== null && typeof o == "object" && "then" in o && typeof o.then == "function" && Promise.resolve(o).catch(() => {
    }), s = r.routerOptions;
  } else
    throw ie("partial-panel-resolver exposes neither _getRoutes() nor _updateRoutes()");
  const a = In(s, e, "partial-panel-resolver");
  await xt(a.call(s?.routes?.[e]), t, `loading ${i} panel`);
}
function ua(i) {
  if (Ve)
    return Ve;
  let e;
  return e = (async () => {
    await zi("config", "tmp", i), await xt(customElements.whenDefined("ha-panel-config"), i, "waiting for ha-panel-config");
    const t = document.createElement("ha-panel-config");
    if (!t)
      throw ie("Failed to create ha-panel-config");
    if (!t.routerOptions?.routes)
      throw ie("ha-panel-config exposes no routes");
    return t.routerOptions;
  })().catch((t) => {
    throw Ve === e && (Ve = void 0), t;
  }), Ve = e, e;
}
async function Gt(i, e) {
  const t = await ua(e), r = In(t, i, "ha-panel-config");
  await xt(r.call(t.routes?.[i]), e, `loading ${i} route`);
}
function ha(i) {
  return zi("history", "history", i);
}
function pa(i) {
  return zi("media-browser", "media-browser", i);
}
const ga = {
  "config-automation": (i) => Gt("automation", i),
  history: ha,
  "config-general": (i) => Gt("general", i),
  "config-labels": (i) => Gt("labels", i),
  "media-browser": pa
};
function ma(i, e) {
  const t = De.get(i);
  if (t)
    return t;
  let r;
  return r = ga[i](e).catch((n) => {
    throw De.get(i) === r && De.delete(i), n;
  }), De.set(i, r), r;
}
function cr(i, e, t) {
  const r = i.filter((s) => !gi(s)), n = new Set(e);
  return {
    requested: [...i],
    alreadyDefined: [...e],
    loaded: i.filter((s) => !n.has(s) && !r.includes(s)),
    missing: r,
    attemptedStrategies: [...t]
  };
}
function fa(i, e, t) {
  for (const [r, n] of e)
    i.some((s) => Li(s).includes(r)) && De.get(r) === n && De.delete(r);
}
async function Cn(i, e) {
  const t = oa(i), r = [], n = An() ? t.filter(gi) : [];
  if (n.length === t.length)
    return cr(t, n, r);
  if (!Pn()) {
    const d = new Set(n), h = {
      requested: [...t],
      alreadyDefined: [...n],
      loaded: [],
      missing: t.filter((p) => !d.has(p)),
      attemptedStrategies: r
    };
    throw new wt(h, ie("A DOM environment is required to load Home Assistant components"));
  }
  const s = la(), a = ca(), o = /* @__PURE__ */ new Map();
  let l;
  try {
    for (const d of da(t.filter((h) => !n.includes(h)))) {
      if (!t.filter((u) => !gi(u)).some((u) => Li(u).includes(d)))
        continue;
      r.push(d);
      const p = ma(d, s);
      o.set(d, p), await p;
    }
  } catch (d) {
    l = d;
  }
  const c = cr(t, n, r);
  if (l !== void 0 || c.missing.length > 0)
    throw fa(c.missing, o), new wt(c, l);
  return c;
}
var _a = /* @__PURE__ */ new Set(["unknown", "unavailable"]);
function Lt(i) {
  return i == null || typeof i == "string" && _a.has(i);
}
function ya(i) {
  if (!(Lt(i) || typeof i != "string" || i.trim() === "")) return i;
}
function va(i) {
  if (Lt(i)) return;
  if (typeof i == "number") return Number.isFinite(i) ? i : void 0;
  if (typeof i != "string" || i.trim() === "") return;
  let e = Number(i);
  return Number.isFinite(e) ? e : void 0;
}
function zt(i) {
  return typeof i == "number" && Number.isFinite(i) && i !== 0 && i !== 1 ? i : void 0;
}
function T() {
  return typeof performance < "u" ? performance.now() : Date.now();
}
function W(i, e, t) {
  i && console.debug("[ha-better-history][perf]", e, t);
}
async function ba(i, e = {}) {
  let t = Math.max(1, Math.floor(e.concurrency ?? 1)), r = [], n = 0, s = 0, a = 0, o = (c, d) => {
    e.onEvent?.({
      event: c,
      taskId: d,
      queuedCount: Math.max(i.length - n, 0),
      activeCount: s,
      completedCount: a
    });
  };
  o("queue.start");
  async function l() {
    for (; n < i.length; ) {
      if (e.isCancelled?.()) {
        o("queue.cancelled");
        return;
      }
      let c = i[n++];
      s += 1, o("queue.task_start", c.id);
      try {
        let d = typeof performance < "u" ? performance.now() : Date.now(), h = {
          task: c,
          value: await c.run(),
          durationMs: (typeof performance < "u" ? performance.now() : Date.now()) - d
        };
        r.push(h), a += 1, o("queue.task_complete", c.id), await e.onResult?.(h);
      } finally {
        --s;
      }
    }
  }
  return await Promise.all(Array.from({ length: Math.min(t, i.length) }, () => l())), r;
}
function Oe(i) {
  return i.map((e) => {
    let t = zt(e.multiplier);
    return JSON.stringify(t === void 0 ? [e.id, e.valueType] : [
      e.id,
      e.valueType,
      t
    ]);
  }).sort().join(",");
}
var wa = 6e4, xa = 3, Sa = 350, Wt = 216e5, mi = 36e5, fi = 432e5, $a = 2500, ka = 8e3, Ma = 15e3, Ta = 300, Ea = 700, Pa = 1100, dr = 80;
function Aa(i) {
  if (i.length <= 2) return i;
  let e = [i[0]];
  for (let t = 1; t < i.length - 1; t++) {
    let r = i[t], n = i[t - 1], s = i[t + 1];
    (r.value !== n.value || s.value !== r.value) && e.push(r);
  }
  return e.push(i[i.length - 1]), e;
}
var Dn = class extends Error {
  constructor(i) {
    super(`History chunk timed out after ${i}ms`), this.name = "HistoryChunkTimeoutError";
  }
};
function Hi(i) {
  return typeof i == "object" && !!i && !Array.isArray(i);
}
function Rn(i, e) {
  return e.reduce((t, r) => Hi(t) ? t[r] : void 0, i);
}
function Ia(i) {
  return i[i.length - 1] ?? "";
}
function On(i) {
  return i instanceof Error ? i.message : String(i);
}
function Ca(i) {
  if (!Hi(i)) return;
  let e = i.status ?? i.statusCode ?? i.status_code;
  return typeof e == "number" ? e : void 0;
}
function Da(i) {
  if (!Hi(i)) return "";
  let e = i.code;
  return typeof e == "string" ? e.toLowerCase() : "";
}
function Ra(i) {
  if (i instanceof Dn) return !0;
  let e = Ca(i);
  if (e !== void 0) return e === 408 || e === 429 || e >= 500;
  let t = On(i).toLowerCase(), r = `${Da(i)} ${t}`;
  return r.includes("timeout") || r.includes("timed out") || r.includes("network") || r.includes("failed to fetch") || r.includes("connection") || r.includes("temporarily unavailable") || r.includes("unavailable") || r.includes("aborted");
}
function Oa(i, e) {
  let t = Math.floor(Math.random() * Math.max(1, e));
  return e * 2 ** Math.max(0, i - 1) + t;
}
function La(i) {
  return new Promise((e) => setTimeout(e, i));
}
function Kt(i = 80) {
  let e = globalThis.requestIdleCallback;
  return e ? new Promise((t) => e(() => t(), { timeout: i })) : new Promise((t) => {
    typeof requestAnimationFrame == "function" ? requestAnimationFrame(() => t()) : setTimeout(t, 0);
  });
}
async function za(i, e) {
  let t;
  try {
    return await Promise.race([i, new Promise((r, n) => {
      t = setTimeout(() => n(new Dn(e)), e);
    })]);
  } finally {
    t !== void 0 && clearTimeout(t);
  }
}
function ot(i) {
  if (typeof i == "number" && Number.isFinite(i)) return "number";
  if (typeof i == "boolean") return "boolean";
  if (typeof i == "string" && i !== "") return "string";
}
function Se(i) {
  let e = Number(i.state), t = i.attributes.unit_of_measurement, r = i.attributes.state_class, n = typeof r == "string" && r.trim() !== "" || typeof t == "string" && t.trim() !== "", s = Lt(i.state) && n ? "number" : ot(Number.isFinite(e) ? e : i.state);
  if (s) return {
    id: `state:${i.entity_id}`,
    kind: "entity_state",
    entityId: i.entity_id,
    label: i.attributes.friendly_name && typeof i.attributes.friendly_name == "string" ? i.attributes.friendly_name : i.entity_id,
    valueType: s,
    unit: s === "number" && typeof t == "string" && t !== "" ? t : void 0
  };
}
function je(i, e, t) {
  let r = Rn(i.attributes, e), n = ot(typeof r == "string" && Number.isFinite(Number(r)) ? Number(r) : r);
  if (n) return {
    id: `attr:${i.entity_id}:${e.join(".")}`,
    kind: "entity_attribute",
    entityId: i.entity_id,
    label: Ia(e),
    path: e,
    valueType: n
  };
}
function Ha(i, e, t = 1) {
  if (e === "number") {
    let r = va(i), n = r === void 0 ? void 0 : r * t;
    return n !== void 0 && Number.isFinite(n) ? n : void 0;
  }
  return e === "boolean" ? typeof i == "boolean" ? i : void 0 : ya(i);
}
function Ln(i, e) {
  let t = i.attributes ?? i.a ?? {};
  return Ha(e.kind === "entity_state" ? i.state ?? i.s : Rn(t, e.path ?? []), e.valueType, zt(e.multiplier));
}
function Ni(i) {
  if (typeof i.lu == "number") return i.lu * 1e3;
  let e = i.last_updated ?? i.last_changed;
  return e ? Date.parse(e) : NaN;
}
function Na(i, e, t) {
  if (i.length === 0) return i;
  let r = e.getTime(), n = Math.min(t.getTime(), Date.now()), s = [...i].sort((l, c) => l.time - c.time), a = s[0], o = s[s.length - 1];
  return [
    ...a.time > r ? [{
      time: r,
      value: a.value
    }] : [],
    ...s,
    ...o.time < n ? [{
      time: n,
      value: o.value
    }] : []
  ];
}
function Fa(i, e) {
  let t = /* @__PURE__ */ new Map();
  if (Array.isArray(i)) return i.forEach((r, n) => {
    let s = r[0]?.entity_id ?? e[n];
    s && t.set(s, r);
  }), t;
  for (let [r, n] of Object.entries(i)) Array.isArray(n) && t.set(r, n);
  return t;
}
function zn(i, e, t = Date.now()) {
  let r = i.states[e.entityId];
  if (!r) return;
  let n = {
    entity_id: r.entity_id,
    state: r.state,
    last_changed: r.last_changed,
    last_updated: r.last_updated,
    attributes: r.attributes
  }, s = Ln(n, e), a = Ni(n), o = Number.isFinite(a) ? a : t;
  return s === void 0 || !Number.isFinite(o) ? void 0 : {
    time: o,
    value: s
  };
}
function Ba(i, e, t, r) {
  let n = zn(i, e, t.getTime());
  return n ? [{
    time: t.getTime(),
    value: n.value
  }, {
    time: Math.min(r.getTime(), Date.now()),
    value: n.value
  }] : [];
}
var Hn = class {
  constructor() {
    this._entities = /* @__PURE__ */ new Map();
  }
  hasStates(i) {
    return (this._entities.get(i)?.states.length ?? 0) > 0;
  }
  hasFullStates(i) {
    let e = this._entities.get(i);
    return e !== void 0 && e.fullCoverage.length > 0 && e.states.length > 0;
  }
  hasCoverage(i, e, t, r) {
    let n = this._entities.get(i);
    return n ? qa(r === "full" ? n.fullCoverage : [...n.stateCoverage, ...n.fullCoverage], e.getTime(), t.getTime()) : !1;
  }
  missingIntervals(i, e, t, r) {
    let n = this._entities.get(i);
    return ja(n ? r === "full" ? n.fullCoverage : [...n.stateCoverage, ...n.fullCoverage] : [], e.getTime(), t.getTime()).map((s) => ({
      start: new Date(s.startTime),
      end: new Date(s.endTime)
    }));
  }
  integrate(i, e, t, r, n) {
    let s = this._entities.get(i) ?? {
      states: [],
      stateCoverage: [],
      fullCoverage: []
    };
    s.states = Ua([...s.states, ...e]), s.stateCoverage = St([...s.stateCoverage, {
      startTime: t.getTime(),
      endTime: r.getTime()
    }]), n === "full" && (s.fullCoverage = St([...s.fullCoverage, {
      startTime: t.getTime(),
      endTime: r.getTime()
    }])), this._entities.set(i, s);
  }
  buildSeries(i, e, t, r) {
    let n = i.kind === "entity_attribute" ? "full" : "state", s = this.coverageEnd(i.entityId, t, r, n);
    return Ka(i, this._entities.get(i.entityId)?.states ?? [], e, t, new Date(s));
  }
  coverageEnd(i, e, t, r) {
    let n = this._entities.get(i);
    return n ? Nn(r === "full" ? n.fullCoverage : [...n.stateCoverage, ...n.fullCoverage], e.getTime(), t.getTime()) : t.getTime();
  }
};
function St(i) {
  let e = i.filter((r) => r.endTime > r.startTime).sort((r, n) => r.startTime - n.startTime), t = [];
  for (let r of e) {
    let n = t[t.length - 1];
    n && r.startTime <= n.endTime + 1 ? n.endTime = Math.max(n.endTime, r.endTime) : t.push({ ...r });
  }
  return t;
}
function qa(i, e, t) {
  return Nn(i, e, t) >= t - 1;
}
function Nn(i, e, t) {
  if (t <= e) return t;
  let r = e;
  for (let n of St(i)) if (!(n.endTime < r)) {
    if (n.startTime > r + 1) break;
    if (r = Math.max(r, n.endTime), r >= t - 1) return t;
  }
  return r;
}
function ja(i, e, t) {
  if (t <= e) return [];
  let r = [], n = e;
  for (let s of St(i)) if (!(s.endTime <= n) && (s.startTime > n + 1 && r.push({
    startTime: n,
    endTime: Math.min(s.startTime, t)
  }), n = Math.max(n, s.endTime), n >= t)) break;
  return n < t && r.push({
    startTime: n,
    endTime: t
  }), r;
}
function Ua(i) {
  let e = /* @__PURE__ */ new Map();
  for (let t of i) {
    let r = Ni(t);
    Number.isFinite(r) && e.set(r, t);
  }
  return [...e.entries()].sort(([t], [r]) => t - r).map(([, t]) => t);
}
function Ga(i, e) {
  let t = e.normalizeDurationMs + e.mergeDurationMs + e.buildDurationMs, r = e.stateCount >= Ma || e.requestDurationMs >= Pa, n = r || e.stateCount >= ka || e.requestDurationMs >= Ea || t >= dr, s = e.stateCount <= $a && e.requestDurationMs <= Ta && t <= dr / 2;
  return n && i > mi ? {
    nextChunkMs: Math.max(mi, Math.floor(i / (r ? 4 : 2))),
    reason: "decrease"
  } : s && i < fi ? {
    nextChunkMs: Math.min(fi, i * 2),
    reason: "increase"
  } : {
    nextChunkMs: i,
    reason: "keep"
  };
}
async function ur(i, e, t, r, n, s, a) {
  if (i.callWS) return i.callWS({
    type: "history/history_during_period",
    start_time: t.toISOString(),
    end_time: r.toISOString(),
    entity_ids: e,
    minimal_response: n,
    no_attributes: s,
    significant_changes_only: a
  });
  let o = new URLSearchParams({
    filter_entity_id: e.join(","),
    end_time: r.toISOString()
  });
  return n && o.set("minimal_response", "1"), s && o.set("no_attributes", "1"), a && o.set("significant_changes_only", "1"), i.callApi("GET", `history/period/${encodeURIComponent(t.toISOString())}?${o.toString()}`);
}
async function Wa(i, e) {
  let t = 1;
  for (; ; ) {
    if (e.isCancelled?.()) throw Error("History request cancelled");
    let r = e.onPerformance ? T() : 0;
    try {
      e.onPerformance?.({
        event: "history.chunk_attempt",
        details: {
          taskId: e.taskId,
          attempt: t,
          maxAttempts: e.maxAttempts,
          timeoutMs: e.timeoutMs
        }
      });
      let n = await za(i(), e.timeoutMs);
      return e.onPerformance?.({
        event: "history.chunk_success",
        details: {
          taskId: e.taskId,
          attempt: t,
          durationMs: Math.round(T() - r)
        }
      }), n;
    } catch (n) {
      let s = Ra(n), a = s && t < e.maxAttempts && !e.isCancelled?.();
      if (e.onPerformance?.({
        event: a ? "history.chunk_retry" : "history.chunk_error",
        details: {
          taskId: e.taskId,
          attempt: t,
          maxAttempts: e.maxAttempts,
          retryable: s,
          error: On(n),
          durationMs: Math.round(T() - r)
        }
      }), !a) throw n;
      await La(Oa(t, e.retryBaseDelayMs)), t += 1;
    }
  }
}
async function hr(i, e, t, r, n, s, a = {}) {
  if (!i.callWS && !i.callApi) throw Error("Home Assistant history API is unavailable");
  let o = [...new Set(e.map((b) => b.entityId))], l = new Set(e.filter((b) => b.kind === "entity_state").map((b) => b.entityId)), c = new Set(e.filter((b) => b.kind === "entity_attribute").map((b) => b.entityId)), d = o.filter((b) => l.has(b)), h = o.filter((b) => c.has(b)), p = a.accumulator ?? new Hn(), u = [], m = Math.max(1, Math.floor(a.chunkTimeoutMs ?? wa)), _ = Math.max(1, Math.floor(a.maxChunkAttempts ?? xa)), x = Math.max(0, Math.floor(a.chunkRetryBaseDelayMs ?? Sa)), $ = (b, E) => Wa(E, {
    taskId: b,
    timeoutMs: m,
    maxAttempts: _,
    retryBaseDelayMs: x,
    isCancelled: a.isCancelled,
    onPerformance: s
  }), A = /* @__PURE__ */ new Map(), K = (b, E, I, O, G, P, Q) => {
    let ae = [
      O,
      E.toISOString(),
      I.toISOString(),
      "minimal",
      "noattr",
      "significant"
    ].join("|"), Ee = A.get(ae);
    Ee ? Ee.entityIds.push(b) : A.set(ae, {
      entityIds: [b],
      start: E,
      end: I,
      coverageKind: O,
      minimalResponse: G,
      noAttributes: P,
      significantChangesOnly: Q
    });
  }, U = [];
  for (let b of d) for (let E of p.missingIntervals(b, t, r, "state")) K(b, E.start, E.end, "state", !0, !0, !0);
  for (let b of h) for (let E of p.missingIntervals(b, t, r, "full")) U.push({
    entityId: b,
    start: E.start,
    end: E.end
  });
  let ue = U.reduce((b, E) => {
    let I = E.end.getTime() - E.start.getTime();
    return b + Math.max(1, Math.ceil(I / Wt));
  }, 0), N = A.size + ue, ct = 0, se = /* @__PURE__ */ new Set(), Ge = async (b, E, I) => {
    let O = ct;
    if (ct += 1, a.isCancelled?.()) return {
      stateCount: 0,
      requestDurationMs: Math.round(I),
      normalizeDurationMs: 0,
      mergeDurationMs: 0,
      buildDurationMs: 0
    };
    await Kt();
    let G = T(), P = Fa(E, b.entityIds), Q = T() - G, ae = [...P.values()].reduce((pe, Pe) => pe + Pe.length, 0);
    s?.({
      event: "history.batch",
      details: {
        batchIndex: O,
        batchCount: N,
        entityCount: b.entityIds.length,
        stateCount: ae,
        requestDurationMs: Math.round(I),
        normalizeDurationMs: Math.round(Q)
      }
    });
    let Ee = T(), dt = /* @__PURE__ */ new Set();
    for (let [pe, Pe] of P) p.integrate(pe, Pe, b.start, b.end, b.coverageKind), dt.add(pe), se.add(pe);
    let ee = T() - Ee;
    s?.({
      event: "history.merge",
      details: {
        batchIndex: O,
        entityCount: b.entityIds.length,
        stateCount: ae,
        mergeDurationMs: Math.round(ee)
      }
    });
    let he = 0;
    if (n) {
      await Kt();
      let pe = T(), Pe = /* @__PURE__ */ new Set();
      for (let L of e) ((b.coverageKind === "full" ? L.kind === "entity_attribute" : L.kind === "entity_state") && dt.has(L.entityId) || !J.has(L.id)) && (L.kind === "entity_attribute" ? p.hasFullStates(L.entityId) : p.hasStates(L.entityId)) && (J.set(L.id, p.buildSeries(L, i, t, r)), Pe.add(L.id));
      let jt = e.map((L) => J.get(L.id)).filter((L) => L !== void 0);
      he = T() - pe, s?.({
        event: "history.progress_series",
        details: {
          batchIndex: O,
          seriesCount: jt.length,
          pointCount: jt.reduce((L, Ds) => L + Ds.points.length, 0),
          buildDurationMs: Math.round(he)
        }
      }), n(jt, [...Pe]), await Kt(120);
    }
    return {
      stateCount: ae,
      requestDurationMs: Math.round(I),
      normalizeDurationMs: Math.round(Q),
      mergeDurationMs: Math.round(ee),
      buildDurationMs: Math.round(he)
    };
  };
  for (let b of A.values()) {
    let E = b.coverageKind === "full" ? "attr" : "state", I = [...new Set(b.entityIds)], O = `${E}:${I.join(",")}:${b.start.toISOString()}:${b.end.toISOString()}`;
    u.push({
      id: O,
      entityIds: I,
      start: b.start,
      end: b.end,
      coverageKind: b.coverageKind,
      run: () => $(O, () => ur(i, I, b.start, b.end, b.minimalResponse, b.noAttributes, b.significantChangesOnly))
    });
  }
  s?.({
    event: "history.start",
    details: {
      sourceCount: e.length,
      entityCount: o.length,
      batchCount: N,
      attributeChunkHours: Wt / 36e5,
      minAttributeChunkHours: mi / 36e5,
      maxAttributeChunkHours: fi / 36e5,
      adaptiveAttributeChunks: U.length > 0,
      cachedSourceCount: e.filter((b) => p.hasCoverage(b.entityId, t, r, b.kind === "entity_attribute" ? "full" : "state")).length,
      chunkTimeoutMs: m,
      maxChunkAttempts: _,
      rangeHours: Math.round((r.getTime() - t.getTime()) / 36e3) / 100
    }
  });
  let J = /* @__PURE__ */ new Map();
  for (let b of e) (b.kind === "entity_attribute" ? p.hasFullStates(b.entityId) : p.hasStates(b.entityId)) && J.set(b.id, p.buildSeries(b, i, t, r));
  await ba(u, {
    concurrency: a.concurrency ?? 1,
    isCancelled: a.isCancelled,
    onEvent: (b) => {
      s?.({
        event: `history.${b.event}`,
        details: {
          taskId: b.taskId,
          queuedCount: b.queuedCount,
          activeCount: b.activeCount,
          completedCount: b.completedCount
        }
      });
    },
    onResult: async ({ task: b, value: E, durationMs: I }) => {
      await Ge(b, E, I);
    }
  });
  let We = 0;
  for (let b of U) {
    let E = Wt;
    for (let I = b.start.getTime(); I < b.end.getTime() && !a.isCancelled?.(); ) {
      let O = new Date(I), G = new Date(Math.min(I + E, b.end.getTime())), P = G.getTime() - O.getTime(), Q = `attr:${b.entityId}:${O.toISOString()}:${G.toISOString()}`;
      s?.({
        event: "history.queue.task_start",
        details: {
          taskId: Q,
          queuedCount: void 0,
          activeCount: 1,
          completedCount: We
        }
      });
      let ae = T(), Ee = await $(Q, () => ur(i, [b.entityId], O, G, !1, !1, !1)), dt = T() - ae;
      We += 1, s?.({
        event: "history.queue.task_complete",
        details: {
          taskId: Q,
          queuedCount: void 0,
          activeCount: 0,
          completedCount: We
        }
      });
      let ee = await Ge({
        entityIds: [b.entityId],
        start: O,
        end: G,
        coverageKind: "full"
      }, Ee, dt), he = Ga(E, ee);
      s?.({
        event: "history.adaptive_chunk",
        details: {
          taskId: Q,
          entityId: b.entityId,
          chunkHours: Math.round(P / 36e3) / 100,
          nextChunkHours: Math.round(he.nextChunkMs / 36e3) / 100,
          stateCount: ee.stateCount,
          requestDurationMs: ee.requestDurationMs,
          processingDurationMs: ee.normalizeDurationMs + ee.mergeDurationMs + ee.buildDurationMs,
          reason: he.reason
        }
      }), E = he.nextChunkMs, I = G.getTime();
    }
  }
  let Bt = s ? T() : 0, Te = e.map((b) => {
    let E = J.get(b.id);
    return E && !se.has(b.entityId) ? E : p.buildSeries(b, i, t, r);
  }), qt = s ? T() - Bt : 0;
  return s?.({
    event: "history.final_series",
    details: {
      seriesCount: Te.length,
      pointCount: Te.reduce((b, E) => b + E.points.length, 0),
      buildDurationMs: Math.round(qt)
    }
  }), Te;
}
function Ka(i, e, t, r, n) {
  let s = e.flatMap((a) => {
    let o = Ln(a, i), l = Ni(a);
    return o !== void 0 && Number.isFinite(l) ? [{
      time: l,
      value: o
    }] : [];
  });
  return {
    source: i,
    points: Aa(s.length > 0 ? Na(s, r, n) : Ba(t, i, r, n))
  };
}
var pr = 6e4, Va = 48;
function gr(i) {
  requestAnimationFrame(() => requestAnimationFrame(i));
}
function mr(i) {
  return i instanceof Error ? i.message : String(i);
}
function ut(i) {
  return `${i.kind === "entity_attribute" ? "full" : "state"}:${i.entityId}`;
}
function fr(i, e) {
  if (i.length !== e.length) return !1;
  for (let t = 0; t < i.length; t++) {
    let r = i[t], n = e[t];
    if (r.source.id !== n.source.id || r.source.valueType !== n.source.valueType || r.points.length !== n.points.length) return !1;
    for (let s = 0; s < r.points.length; s++) {
      let a = r.points[s], o = n.points[s];
      if (a.time !== o.time || a.value !== o.value) return !1;
    }
  }
  return !0;
}
function Xa(i, e) {
  let t = i.findIndex((s) => s.time === e.time);
  if (t !== -1) {
    if (i[t].value === e.value) return i;
    let s = [...i];
    return s[t] = e, s;
  }
  let r = -1;
  for (let s = i.length - 1; s >= 0; s--) if (i[s].time < e.time) {
    r = s;
    break;
  }
  let n = r === -1 ? void 0 : i[r];
  if (n?.value === e.value) {
    let s;
    for (let a = r - 1; a >= 0; a--) if (i[a].time < n.time) {
      s = i[a];
      break;
    }
    if (s?.value === e.value) {
      let a = [...i];
      return a[r] = e, a.sort((o, l) => o.time - l.time);
    }
    return [...i, e].sort((a, o) => a.time - o.time);
  }
  return [...i, e].sort((s, a) => s.time - a.time);
}
function Ya(i, e) {
  let t = i.findIndex((n) => n.time >= e);
  if (t === -1) return i.length > 1 ? [i[i.length - 1]] : i;
  let r = Math.max(0, t - 1);
  return r === 0 ? i : i.slice(r);
}
var Za = class {
  constructor(i) {
    this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "", this.debugPerformance = !1, this._prevKey = "", this._nextSessionId = 0, this._progressUpdateScheduled = !1, this._lastProgressUpdateMs = 0, this.host = i, i.addController(this);
  }
  hostConnected() {
  }
  hostDisconnected() {
  }
  _createSession(i, e, t) {
    this._session && (this._session.cancelled = !0);
    let r = {
      id: ++this._nextSessionId,
      startTime: e.getTime(),
      endTime: t.getTime(),
      cancelled: !1,
      activeLoads: 0,
      sources: [...i],
      sourceStates: new Map(i.map((n) => [n.id, "queued"])),
      activeEntityLoads: /* @__PURE__ */ new Map(),
      accumulator: new Hn()
    };
    return this._session = r, r;
  }
  _cancelSession() {
    this._session && (this._session.cancelled = !0), this._session = void 0, this._progressUpdateScheduled = !1;
  }
  _activeSession(i, e) {
    let t = this._session;
    if (t && !t.cancelled) return t.startTime === i.getTime() && t.endTime === e.getTime() ? t : void 0;
  }
  _isCurrentSession(i) {
    return this._session === i && !i.cancelled;
  }
  _addSessionSources(i, e) {
    let t = new Set(i.sources.map((r) => r.id));
    for (let r of e) t.has(r.id) || (t.add(r.id), i.sources.push(r));
  }
  _hasActiveEntityLoad(i, e) {
    return (i.activeEntityLoads.get(ut(e)) ?? 0) > 0;
  }
  _beginLoad(i, e) {
    i.activeLoads += 1;
    for (let t of e) {
      i.sourceStates.set(t.id, "loading");
      let r = ut(t);
      i.activeEntityLoads.set(r, (i.activeEntityLoads.get(r) ?? 0) + 1);
    }
  }
  _completeLoad(i, e) {
    i.activeLoads = Math.max(0, i.activeLoads - 1);
    for (let t of e) {
      let r = ut(t), n = Math.max(0, (i.activeEntityLoads.get(r) ?? 0) - 1);
      n > 0 ? i.activeEntityLoads.set(r, n) : i.activeEntityLoads.delete(r);
    }
    this.loading = i.activeLoads > 0;
  }
  _sessionSources(i, e) {
    return e.filter((t) => i.sourceStates.has(t.source.id));
  }
  _hasAccumulatorSeries(i, e) {
    return e.kind === "entity_attribute" ? i.accumulator.hasFullStates(e.entityId) : i.accumulator.hasStates(e.entityId);
  }
  _availableSessionSeries(i, e, t, r, n) {
    let s = this._sessionSources(i, n), a = new Set(s.map((o) => o.source.id));
    for (let o of i.sources) !a.has(o.id) && i.sourceStates.has(o.id) && this._hasAccumulatorSeries(i, o) && (s.push(i.accumulator.buildSeries(o, e, t, r)), a.add(o.id));
    return s;
  }
  _requestProgressUpdate(i) {
    if (this._progressUpdateScheduled) return;
    this._progressUpdateScheduled = !0;
    let e = T() - this._lastProgressUpdateMs, t = Math.max(0, Va - e);
    setTimeout(() => {
      requestAnimationFrame(() => {
        this._progressUpdateScheduled = !1, this._isCurrentSession(i) && (this._lastProgressUpdateMs = T(), this.host.requestUpdate());
      });
    }, t);
  }
  fetch(i, e, t, r) {
    let n = `${Oe(e)}|${t.getTime()}|${r.getTime()}`;
    if (n === this._prevKey && !this.error) return;
    if (this._prevKey = n, e.length === 0) {
      this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "", this.host.requestUpdate();
      return;
    }
    if (!i) {
      this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "No hass object", this.host.requestUpdate();
      return;
    }
    let s = this._createSession(e, t, r), a = T();
    this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !0, this.error = "", this._beginLoad(s, e), this.debugPerformance && W(this.debugPerformance, "controller.fetch_start", {
      sessionId: s.id,
      sourceCount: e.length,
      rangeHours: Math.round((r.getTime() - t.getTime()) / 36e3) / 100
    }), this.host.requestUpdate(), hr(i, s.sources, t, r, (o, l) => {
      if (!this._isCurrentSession(s)) return;
      let c = T(), d = this._availableSessionSeries(s, i, t, r, o);
      this.series = this._mergeSeries(this.series.filter((h) => !s.sources.some((p) => p.id === h.source.id)), d), this.changedSourceIds = new Set(l);
      for (let h of d) s.sourceStates.set(h.source.id, "partial");
      this._requestProgressUpdate(s), this.debugPerformance && W(this.debugPerformance, "controller.progress_update", {
        sessionId: s.id,
        sourceCount: o.length,
        pointCount: o.reduce((h, p) => h + p.points.length, 0),
        updateDurationMs: Math.round(T() - c)
      });
    }, this.debugPerformance ? (o) => {
      W(this.debugPerformance, o.event, o.details);
    } : void 0, {
      isCancelled: () => !this._isCurrentSession(s),
      chunkTimeoutMs: pr,
      accumulator: s.accumulator
    }).then((o) => {
      this._isCurrentSession(s) && gr(() => {
        if (!this._isCurrentSession(s)) return;
        let l = T(), c = this._availableSessionSeries(s, i, t, r, o), d = this._mergeSeries(this.series.filter((h) => !s.sources.some((p) => p.id === h.source.id)), c);
        fr(this.series, d) || (this.series = d), this.changedSourceIds = /* @__PURE__ */ new Set();
        for (let h of c) s.sourceStates.set(h.source.id, "ready");
        this._completeLoad(s, e), this.host.requestUpdate(), this.debugPerformance && W(this.debugPerformance, "controller.fetch_complete", {
          sessionId: s.id,
          sourceCount: o.length,
          pointCount: o.reduce((h, p) => h + p.points.length, 0),
          totalDurationMs: Math.round(T() - a),
          updateDurationMs: Math.round(T() - l)
        });
      });
    }).catch((o) => {
      if (this._isCurrentSession(s)) {
        for (let l of e) s.sourceStates.set(l.id, "error");
        this.error = mr(o), this._completeLoad(s, e), this.host.requestUpdate(), this.debugPerformance && W(this.debugPerformance, "controller.fetch_error", {
          sessionId: s.id,
          totalDurationMs: Math.round(T() - a),
          error: this.error
        });
      }
    });
  }
  setImportedSeries(i, e, t) {
    this._cancelSession(), this.series = i, this.changedSourceIds = new Set(i.map((r) => r.source.id)), this.loading = !1, this.error = "", this._prevKey = `${Oe(i.map((r) => r.source))}|${e.getTime()}|${t.getTime()}`, this.host.requestUpdate();
  }
  setError(i) {
    this._cancelSession(), this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = i, this.host.requestUpdate();
  }
  clearChangedSourceIds() {
    this.changedSourceIds.size !== 0 && (this.changedSourceIds = /* @__PURE__ */ new Set());
  }
  addSources(i, e, t, r) {
    if (!i || e.length === 0) return;
    let n = this._activeSession(t, r) ?? this._createSession(this.series.map((p) => p.source), t, r), s = /* @__PURE__ */ new Set([...this.series.map((p) => p.source.id), ...n.sourceStates.keys()]), a = e.filter((p) => !s.has(p.id));
    if (a.length === 0) return;
    let o = new Set(n.activeEntityLoads.keys());
    this._addSessionSources(n, a);
    let l = a.filter((p) => !this._hasActiveEntityLoad(n, p)), c = new Set(l.map((p) => p.id)), d = n.sources.filter((p) => c.has(p.id) || !o.has(ut(p))), h = T();
    for (let p of a) n.sourceStates.set(p.id, l.includes(p) ? "queued" : "loading");
    if (l.length === 0) {
      let p = this._availableSessionSeries(n, i, t, r, []);
      if (p.length > 0) {
        this._mergePartial(p), this.changedSourceIds = new Set(p.map((u) => u.source.id));
        for (let u of p) n.sourceStates.set(u.source.id, "partial");
      }
      this.loading = n.activeLoads > 0, this._requestProgressUpdate(n), this.debugPerformance && W(this.debugPerformance, "controller.add_sources_joined_active_load", {
        sessionId: n.id,
        sourceCount: a.length,
        existingSourceCount: this.series.length
      });
    } else this.loading = !0, this._beginLoad(n, l), this.debugPerformance && W(this.debugPerformance, "controller.add_sources_start", {
      sessionId: n.id,
      sourceCount: l.length,
      joinedActiveSourceCount: a.length - l.length,
      existingSourceCount: this.series.length,
      rangeHours: Math.round((r.getTime() - t.getTime()) / 36e3) / 100
    }), this.host.requestUpdate(), hr(i, d, t, r, (p, u) => {
      if (!this._isCurrentSession(n)) return;
      let m = T(), _ = this._availableSessionSeries(n, i, t, r, p);
      this._mergePartial(_), this.changedSourceIds = new Set(u);
      for (let x of _) n.sourceStates.set(x.source.id, "partial");
      this._requestProgressUpdate(n), this.debugPerformance && W(this.debugPerformance, "controller.add_sources_progress", {
        sessionId: n.id,
        sourceCount: p.length,
        pointCount: p.reduce((x, $) => x + $.points.length, 0),
        mergeDurationMs: Math.round(T() - m)
      });
    }, this.debugPerformance ? (p) => {
      W(this.debugPerformance, p.event, p.details);
    } : void 0, {
      isCancelled: () => !this._isCurrentSession(n),
      chunkTimeoutMs: pr,
      accumulator: n.accumulator
    }).then((p) => {
      this._isCurrentSession(n) && gr(() => {
        if (!this._isCurrentSession(n)) return;
        let u = T(), m = this._availableSessionSeries(n, i, t, r, p), _ = this._mergeSeries(this.series, m);
        fr(this.series, _) || (this.series = _), this.changedSourceIds = /* @__PURE__ */ new Set();
        for (let x of m) n.sourceStates.set(x.source.id, "ready");
        this._completeLoad(n, l), this.host.requestUpdate(), this.debugPerformance && W(this.debugPerformance, "controller.add_sources_complete", {
          sessionId: n.id,
          sourceCount: p.length,
          pointCount: p.reduce((x, $) => x + $.points.length, 0),
          totalDurationMs: Math.round(T() - h),
          mergeDurationMs: Math.round(T() - u)
        });
      });
    }).catch((p) => {
      if (this._isCurrentSession(n)) {
        for (let u of l) n.sourceStates.set(u.id, "error");
        this.error = mr(p), this._completeLoad(n, l), this.host.requestUpdate(), this.debugPerformance && W(this.debugPerformance, "controller.add_sources_error", {
          sessionId: n.id,
          totalDurationMs: Math.round(T() - h),
          error: this.error
        });
      }
    });
  }
  updateLivePoints(i, e, t, r) {
    if (!i || e.length === 0 || this.series.length === 0) return;
    let n = t.getTime(), s = r.getTime(), a = !1, o = new Map(e.map((c) => [c.id, c])), l = this.series.map((c) => {
      let d = o.get(c.source.id);
      if (!d) return c;
      let h = zn(i, d, s);
      if (!h) return c;
      let p = {
        ...h,
        time: Math.min(Math.max(h.time, n), s)
      }, u = Ya(Xa(c.points, p), n);
      return u === c.points ? c : (a = !0, {
        ...c,
        points: u
      });
    });
    a && (this.series = l, this.changedSourceIds = /* @__PURE__ */ new Set(), this.host.requestUpdate());
  }
  _mergeSeries(i, e) {
    let t = [...i];
    for (let r of e) {
      let n = t.findIndex((s) => s.source.id === r.source.id);
      n === -1 ? t.push(r) : t[n] = r;
    }
    return t;
  }
  _mergePartial(i) {
    this.series = this._mergeSeries(this.series, i);
  }
  removeSources(i) {
    if (i.length === 0) return;
    let e = new Set(i);
    this.series = this.series.filter((t) => !e.has(t.source.id)), this.changedSourceIds = /* @__PURE__ */ new Set();
    for (let t of i) this._session?.sourceStates.delete(t);
    this._prevKey = `${Oe(this.series.map((t) => t.source))}|`, this.host.requestUpdate();
  }
}, nt = [
  "#ff9800",
  "#42a5f5",
  "#66bb6a",
  "#ec407a",
  "#ab47bc",
  "#26a69a"
], Fi = {
  current_temperature: "#42a5f5",
  temperature: "#ff9800"
}, Ja = new Set(Object.values(Fi)), Re = nt.filter((i) => !Ja.has(i)), Qa = /* @__PURE__ */ new Set([
  "primary",
  "accent",
  "red",
  "pink",
  "purple",
  "deep-purple",
  "indigo",
  "blue",
  "light-blue",
  "cyan",
  "teal",
  "green",
  "light-green",
  "lime",
  "yellow",
  "amber",
  "orange",
  "deep-orange",
  "brown",
  "grey",
  "blue-grey"
]);
function st(i) {
  return Re[i % Re.length];
}
function yt(i) {
  return i.trim().toLowerCase();
}
function Vt(i) {
  return typeof CSS > "u" || typeof CSS.supports != "function" || CSS.supports("color", i);
}
function eo(i) {
  let e = i.trim();
  if (!e) return;
  let t = e.replace(/[\s_-]+/g, "").toLowerCase();
  if (Qa.has(e)) return `var(--${e}-color, ${t !== e && Vt(t) ? t : e})`;
  if (Vt(e)) return e;
  if (t !== e && Vt(t)) return t;
}
function _r(i) {
  return `hsl(${(i * 137.508 % 360).toFixed(1)} 68% 52%)`;
}
function to(i, e, t) {
  let r = eo(i);
  if (r && !e.has(yt(r))) return r;
  let n = [
    ...Re.slice(t % Re.length),
    ...Re.slice(0, t % Re.length),
    ...nt
  ];
  for (let o of n) if (!e.has(yt(o))) return o;
  let s = t, a = _r(s);
  for (; e.has(yt(a)); ) s += 1, a = _r(s);
  return a;
}
function io(i) {
  return yt(i);
}
function $t(i) {
  let e = i?.trim().toLowerCase();
  if (e) {
    if (e === "°c" || e === "c" || e === "celsius") return "c";
    if (e === "°f" || e === "f" || e === "fahrenheit") return "f";
    if (e === "k" || e === "kelvin") return "k";
  }
}
function Y(i) {
  return $t(i) !== void 0;
}
function be(i, e) {
  let t = $t(i), r = $t(e);
  return t !== void 0 && t === r;
}
function Bi(i) {
  let e = $t(i);
  return e ? `temperature:${e}` : i && i.trim() !== "" ? i : "__unitless__";
}
function ro(i) {
  if (!Number.isFinite(i) || Number.isInteger(i)) return 0;
  let e = i.toString().toLowerCase();
  if (e.includes("e-")) {
    let [t, r] = e.split("e-"), n = t.split(".")[1]?.length ?? 0;
    return Math.min(n + Number(r), 4);
  }
  return Math.min(e.split(".")[1]?.length ?? 0, 4);
}
function ht(i, e) {
  let t = 10 ** e;
  return Math.round(i * t) / t;
}
function Fn(i, e, t = 5) {
  if (!Number.isFinite(i) || !Number.isFinite(e)) return [i, e];
  let r = Math.abs(e - i);
  if (r < 1e-10) return [i];
  let n = no(r / (Math.max(t, 2) - 1)), s = Math.floor(i / n) * n, a = Math.ceil(e / n) * n, o = n * 1e-8, l = [];
  for (let c = s; c <= a + o; c += n) l.push(so(c, n));
  return l;
}
function no(i) {
  if (i <= 0) return 1;
  let e = Math.floor(Math.log10(Math.abs(i))), t = i / 10 ** e, r;
  return r = t < 1.5 ? 1 : t < 3 ? 2 : t < 7 ? 5 : 10, r * 10 ** e;
}
function so(i, e) {
  let t = Math.max(0, -Math.floor(Math.log10(Math.abs(e) || 1)) + 1);
  return parseFloat(i.toFixed(t));
}
function qi(i) {
  let e = 0;
  for (let t of i) {
    let [r, n = "0"] = String(t).toLowerCase().split("e"), s = r.split(".")[1]?.length ?? 0;
    e = Math.max(e, s - Number(n));
  }
  return e;
}
function ao(i, e, t) {
  let r = e - i;
  if (r < 1e-6) {
    let o = Math.max(Math.abs(e) * 0.05, 1);
    return {
      min: ht(i - o, t),
      max: ht(e + o, t)
    };
  }
  let n = Math.max(r * 0.08, 10 ** -t), s = 10 ** t, a = Math.ceil(n * s) / s;
  return {
    min: ht(i - a, t),
    max: ht(e + a, t)
  };
}
function oo(i) {
  return 28 + (Math.max(i, 1) - 1) * 214 + 180 + 18;
}
var lo = 0.1, yr = 12, co = 2.5;
function vr(i) {
  return Math.max(i.max - i.min, 1e-9);
}
function br(i) {
  return (i.min + i.max) / 2;
}
function pt(i) {
  return Math.log10(Math.max(Math.abs(i), 1e-9));
}
function _i(i, e) {
  let t = Math.abs(pt(vr(i)) - pt(vr(e))), r = Math.abs(pt(br(i)) - pt(br(e))), n = yi(i.unit) === yi(e.unit) ? 0 : 2;
  return t + r * 0.6 + n;
}
function yi(i) {
  return Bi(i);
}
function uo(i) {
  return i.length > 0 && i.every((e) => Y(e.unit));
}
function ho(i) {
  if (i.length < 2) return !1;
  let e = Math.min(...i.map((l) => l.min)), t = Math.max(...i.map((l) => l.max)), r = Math.max(t - e, 1e-9), n = i.map((l) => l.max - l.min).filter((l) => l > 1e-6);
  if (n.length < 2) return !1;
  let s = Math.min(...n), a = Math.max(...n), o = n.find((l) => l / r <= lo);
  return o !== void 0 && r / o >= co && (a / Math.max(s, 1e-9) >= yr || r / s >= yr);
}
function po(i) {
  let e = i[0], t = i[1], r = -1 / 0;
  for (let n = 0; n < i.length; n++) for (let s = n + 1; s < i.length; s++) {
    let a = _i(i[n], i[s]);
    a > r && (r = a, e = i[n], t = i[s]);
  }
  return e.order <= t.order ? [e, t] : [t, e];
}
function go(i, e) {
  let t = i.filter((c) => c.scalePreference === "primary"), r = i.filter((c) => c.scalePreference === "secondary"), n = i.filter((c) => c.scalePreference === "auto");
  if (r.length > 0 && r.length < i.length) return [[...t, ...n], r];
  if (t.length > 0 || !e || !ho(i)) return [i, []];
  let [s, a] = po(i), o = [], l = [];
  for (let c of i) c.id === s.id ? o.push(c) : c.id === a.id ? l.push(c) : _i(c, s) <= _i(c, a) ? o.push(c) : l.push(c);
  return [o, l];
}
function mo(i, e) {
  let t = Bn(i);
  return t.length >= 2 ? [t[0].series, t[1].series] : go(i, e);
}
function Bn(i) {
  let e = [];
  for (let t of i) {
    let r = yi(t.unit), n = e.find((s) => s.unit === r);
    n ? n.series.push(t) : e.push({
      unit: r,
      series: [t]
    });
  }
  return e;
}
function fo(i) {
  let e = Bn(i);
  if (e.length <= 2) return [i];
  let t = [];
  for (let r = 0; r < e.length; r += 2) t.push(e.slice(r, r + 2).flatMap((n) => n.series));
  return t;
}
function wr(i, e, t, r, n) {
  let s = Math.min(...r.map((d) => d.min)), a = Math.max(...r.map((d) => d.max)), o = Math.max(...r.map((d) => d.precision)), l = ao(s, a, o), c = Fn(l.min, l.max);
  return {
    ids: new Set(r.map((d) => d.id)),
    graphKey: i,
    sourceGraphKey: e,
    axis: t,
    min: l.min,
    max: l.max,
    precision: Math.max(o, qi(c)),
    ticks: c,
    top: n,
    height: 180
  };
}
function _o(i, e = {}) {
  let t = e.autoScaleSplit ?? !0, r = [];
  for (let [s, a] of i.entries()) {
    if (a.valueType !== "number" && a.valueType !== "boolean") continue;
    let o = a.points.map((_) => Number(_.value)).filter((_) => Number.isFinite(_)), l = a.scaleMode === "manual" && a.scaleMin !== void 0 ? a.scaleMin : 0, c = a.scaleMode === "manual" && a.scaleMax !== void 0 ? a.scaleMax : 1, d = a.valueType === "boolean" ? 0 : o.length > 0 ? Math.min(...o) : Math.min(l, c), h = a.valueType === "boolean" ? 1 : o.length > 0 ? Math.max(...o) : Math.max(l, c), p = a.valueType === "boolean" || o.length === 0 ? 0 : Math.max(...o.map((_) => ro(_))), u = a.valueType === "boolean" ? "group:boolean" : a.scaleGroupKey, m = r.find((_) => _.key === u);
    m || (m = {
      key: u,
      series: []
    }, r.push(m)), a.scaleMode === "manual" && (a.scaleMin !== void 0 && (d = Math.min(d, a.scaleMin)), a.scaleMax !== void 0 && (h = Math.max(h, a.scaleMax))), m.series.push({
      id: a.id,
      unit: a.unit,
      min: d,
      max: h,
      precision: p,
      scalePreference: a.scalePreference,
      order: s
    });
  }
  let n = 0;
  return r.flatMap((s) => (s.key === "group:boolean" ? [s.series] : fo(s.series)).flatMap((a, o) => {
    let l = o === 0 ? s.key : `${s.key}::unit-graph:${o + 1}`, c = t && s.key !== "group:temperature" && !uo(a), [d, h] = s.key === "group:boolean" ? [a, []] : mo(a, c), p = 28 + n++ * 214, u = wr(l, s.key, "left", d, p);
    return h.length > 0 ? [u, wr(l, s.key, "right", h, p)] : [u];
  }));
}
function qn(i, e, t, r) {
  let n = i.map((l) => ({
    time: l.time,
    value: Number(l.value)
  })).filter((l) => Number.isFinite(l.value)), s = r * 4;
  if (n.length <= s) return n;
  let a = /* @__PURE__ */ new Map();
  n.forEach((l, c) => {
    let d = Math.floor(t + (l.time - e.start) / (e.end - e.start) * r), h = a.get(d);
    h ? h.push({
      ...l,
      index: c
    }) : a.set(d, [{
      ...l,
      index: c
    }]);
  });
  let o = /* @__PURE__ */ new Map();
  for (let l of a.values()) {
    let c = l[0], d = l[l.length - 1], h = l.reduce((u, m) => m.value < u.value ? m : u, c), p = l.reduce((u, m) => m.value > u.value ? m : u, c);
    for (let u of [
      c,
      h,
      p,
      d
    ]) o.set(u.index, u);
  }
  return [...o.values()].sort((l, c) => l.index - c.index).map(({ time: l, value: c }) => ({
    time: l,
    value: c
  }));
}
function Xt(i, e) {
  return 40 + (i - e.start) / (e.end - e.start) * 640;
}
function yo(i, e) {
  let t = e.max - e.min;
  if (t < 1e-6) return e.top + e.height / 2;
  let r = e.height - 10;
  return e.top + 5 + r - (i - e.min) / t * r;
}
function xr(i, e) {
  if (i.length === 0) return;
  if (e <= i[0].time) return i[0].value;
  let t = i[i.length - 1];
  if (e >= t.time) return t.value;
  for (let r = 0; r < i.length - 1; r++) {
    let n = i[r], s = i[r + 1];
    if (e >= n.time && e <= s.time) {
      let a = s.time - n.time;
      return a <= 0 ? n.value : n.value + (e - n.time) / a * (s.value - n.value);
    }
  }
}
function vo(i) {
  let e = /* @__PURE__ */ new Map();
  for (let t of i) {
    if (!t.id.startsWith("attr:")) continue;
    let r = t.id.split(":");
    if (r.length < 3) continue;
    let n = r[1], s = r.slice(2).join(":");
    e.has(n) || e.set(n, {});
    let a = e.get(n);
    s === "current_temperature" || s === "temperature" && !a.temp ? a.temp = t.id : s === "hvac_action" && (a.hvac = t.id);
  }
  for (let [, t] of e) if (t.temp && t.hvac) return {
    tempId: t.temp,
    hvacId: t.hvac
  };
}
function jn(i, e, t) {
  let r = vo(i);
  if (!r) return [];
  let n = i.find((l) => l.id === r.tempId), s = i.find((l) => l.id === r.hvacId);
  if (!n || !s) return [];
  let a = e.find((l) => l.ids.has(n.id));
  if (!a) return [];
  let o = n.points.map((l) => ({
    time: l.time,
    value: Number(l.value)
  })).filter((l) => Number.isFinite(l.value)).sort((l, c) => l.time - c.time);
  return o.length === 0 ? [] : bo(s.points, t).filter((l) => l.value === "heating").reduce((l, c) => {
    let d = l[l.length - 1];
    return d && Math.abs(d.end - c.start) < 1 ? d.end = c.end : l.push({
      start: c.start,
      end: c.end
    }), l;
  }, []).flatMap(({ start: l, end: c }, d) => {
    let h = [
      {
        time: l,
        value: xr(o, l)
      },
      ...o.filter((m) => m.time > l && m.time < c),
      {
        time: c,
        value: xr(o, c)
      }
    ].filter((m) => m.value !== void 0);
    if (h.length === 0) return [];
    let p = a.top + a.height, u = [
      `${Xt(l, t).toFixed(1)},${p.toFixed(1)}`,
      ...h.map((m) => `${Xt(m.time, t).toFixed(1)},${yo(m.value, a).toFixed(1)}`),
      `${Xt(c, t).toFixed(1)},${p.toFixed(1)}`
    ].join(" ");
    return [{
      id: `${s.id}:heat:${d}`,
      points: u
    }];
  });
}
function bo(i, e) {
  let t = Date.now(), r = [...i].sort((o, l) => o.time - l.time), n = r.findIndex((o) => o.time >= e.start), s = n === -1 ? r.length : n, a = s > 0 ? r.slice(s - 1) : r;
  return a.flatMap((o, l) => {
    let c = Math.max(o.time, e.start), d = Math.min(a[l + 1]?.time ?? e.end, e.end, t);
    return d > c ? [{
      start: c,
      end: d,
      value: o.value
    }] : [];
  });
}
var Un = 36;
function H(i, e) {
  return 40 + (i - e.start) / (e.end - e.start) * 640;
}
function re(i, e) {
  let t = e.max - e.min;
  if (t < 1e-6) return e.top + e.height / 2;
  let r = e.height - 10;
  return e.top + 5 + r - (i - e.min) / t * r;
}
function Ht(i, e) {
  return e.find((t) => t.ids.has(i.id));
}
function Gn(i, e) {
  return ji(i, e, !0);
}
function ji(i, e, t) {
  let r = Date.now(), n = [...i.points].sort((l, c) => l.time - c.time), s = n.findIndex((l) => l.time >= e.start), a = s === -1 ? n.length : s, o = a > 0 ? n.slice(a - 1) : n;
  return o.flatMap((l, c) => {
    let d = Math.max(l.time, e.start), h = o[c + 1]?.time, p = t ? e.end : l.time, u = Math.min(h ?? p, e.end, r);
    return u > d ? [{
      start: d,
      end: u,
      value: l.value
    }] : [];
  });
}
var wo = /* @__PURE__ */ new Set([
  "off",
  "idle",
  "none",
  "false"
]);
function Wn(i, e, t, r) {
  if (typeof i == "boolean") return i ? e : "var(--better-history-muted-color, var(--secondary-text-color, #888))";
  let n = String(i);
  return wo.has(n.toLowerCase()) ? "var(--better-history-muted-color, var(--secondary-text-color, #888))" : (t.has(n) || t.set(n, nt[(r + t.size) % nt.length]), t.get(n));
}
function xo(i, e) {
  return i + 34 + Math.max(e - 1, 0) * 14;
}
function So(i, e, t, r) {
  return i.flatMap((n) => {
    if (n.valueType !== "number" && n.valueType !== "boolean" || n.lineMode === "column") return [];
    let s = Ht(n, e);
    if (!s) return [];
    let a = qn(Kn(n.points, t, n.lineMode, r), t, 40, 640), { points: o, pathLength: l } = n.lineMode === "line" ? Yn(a, t, s) : Xn(a, t, s);
    return [{
      id: n.id,
      color: n.color,
      points: o,
      pathLength: l,
      lineWidth: n.lineWidth
    }];
  });
}
function Kn(i, e, t, r) {
  let n = i.map((c) => ({
    time: c.time,
    value: Number(c.value)
  })).filter((c) => Number.isFinite(c.value)).sort((c, d) => c.time - d.time), s = n.filter((c) => c.time >= e.start && c.time <= e.end);
  if (t === "line") return $o(n, s, e);
  let a = [...n].reverse().find((c) => c.time < e.start), o = a && (s.length === 0 || s[0].time > e.start) ? [{
    time: e.start,
    value: a.value
  }, ...s] : s, l = o[o.length - 1];
  return r.extendStairToEnd && l && l.time < e.end ? [...o, {
    time: e.end,
    value: l.value
  }] : o;
}
function Sr(i, e, t) {
  if (!i || !e || i.time === e.time || i.time > t || e.time < t) return;
  let r = (t - i.time) / (e.time - i.time);
  return {
    time: t,
    value: i.value + (e.value - i.value) * r
  };
}
function $o(i, e, t) {
  let r = [...i].reverse().find((c) => c.time < t.start), n = i.find((c) => c.time > t.start), s = [...i].reverse().find((c) => c.time < t.end), a = i.find((c) => c.time > t.end), o = e[0]?.time === t.start ? void 0 : Sr(r, n, t.start), l = e[e.length - 1]?.time === t.end ? void 0 : Sr(s, a, t.end);
  return [
    o,
    ...e,
    l
  ].filter((c) => c !== void 0);
}
function Vn(i) {
  return i.min <= 0 && i.max >= 0 ? 0 : i.min > 0 ? i.min : i.max;
}
function ko(i, e, t, r) {
  return i.flatMap((n) => {
    if (n.valueType !== "number" && n.valueType !== "boolean" || n.lineMode !== "column") return [];
    let s = Ht(n, e);
    if (!s) return [];
    let a = re(Vn(s), s);
    return ji(n, t, r.extendColumnToEnd).flatMap((o, l) => {
      let c = Number(o.value);
      if (!Number.isFinite(c)) return [];
      let d = H(o.start, t), h = H(o.end, t), p = re(c, s), u = Math.max(h - d, 1);
      return [{
        id: `${n.id}:${l}`,
        x: d,
        y: Math.min(p, a),
        width: u,
        height: Math.max(Math.abs(a - p), 1),
        fill: n.color
      }];
    });
  });
}
function Mo(i, e, t) {
  let r = e + 10, n = 0;
  return i.flatMap((s, a) => {
    if (s.valueType === "number" || s.valueType === "boolean") return [];
    let o = r + n * 14;
    n += 1;
    let l = /* @__PURE__ */ new Map();
    return Gn(s, t).reduce((c, d) => {
      let h = Wn(d.value, s.color, l, a), p = c[c.length - 1];
      return p && p.fill === h && Math.abs(p.end - d.start) < 1 ? p.end = d.end : c.push({
        start: d.start,
        end: d.end,
        fill: h
      }), c;
    }, []).map((c, d) => {
      let h = H(c.start, t), p = Math.max(H(c.end, t) - h, 1);
      return {
        id: `${s.id}:${d}`,
        x: h,
        y: o,
        width: p,
        fill: c.fill
      };
    });
  });
}
function To(i) {
  return i.flatMap((e) => {
    let t = e.height - 10;
    return e.ticks.map((r) => ({
      y: e.top + 5 + t - (r - e.min) / (e.max - e.min) * t,
      value: Zn(r, qi(e.ticks))
    }));
  });
}
function Xn(i, e, t) {
  if (i.length === 0) return {
    points: "",
    pathLength: 0
  };
  if (i.length === 1) return {
    points: `${H(i[0].time, e).toFixed(1)},${re(i[0].value, t).toFixed(1)}`,
    pathLength: 0
  };
  let r = [], n = 0;
  for (let s = 0; s < i.length - 1; s++) {
    let a = i[s], o = i[s + 1], l = H(a.time, e), c = re(a.value, t), d = H(o.time, e), h = re(o.value, t);
    s === 0 && r.push(`${l.toFixed(1)},${c.toFixed(1)}`), r.push(`${d.toFixed(1)},${c.toFixed(1)}`), r.push(`${d.toFixed(1)},${h.toFixed(1)}`), n += Math.abs(d - l) + Math.abs(h - c);
  }
  return {
    points: r.join(" "),
    pathLength: n
  };
}
function Yn(i, e, t) {
  if (i.length === 0) return {
    points: "",
    pathLength: 0
  };
  let r = 0, n;
  return {
    points: i.map((s) => {
      let a = H(s.time, e), o = re(s.value, t);
      return n && (r += Math.hypot(a - n.x, o - n.y)), n = {
        x: a,
        y: o
      }, `${a.toFixed(1)},${o.toFixed(1)}`;
    }).join(" "),
    pathLength: r
  };
}
function Zn(i, e) {
  let t = i.toFixed(Math.min(20, Math.max(0, e))), r = t.includes(".") ? t.replace(/\.?0+$/, "") : t;
  return r === "-0" ? "0" : r;
}
var Qe = 6e4, oe = 60 * Qe, te = 24 * oe, Yt = [
  10 * Qe,
  15 * Qe,
  20 * Qe,
  30 * Qe,
  oe,
  2 * oe,
  3 * oe,
  4 * oe,
  6 * oe,
  8 * oe,
  12 * oe,
  te,
  2 * te,
  3 * te,
  7 * te,
  14 * te,
  30 * te,
  60 * te,
  90 * te
];
function Eo(i, e) {
  for (let t of Yt) if (i / t <= e) return t;
  return Yt[Yt.length - 1];
}
function Jn(i, e, t = 12) {
  let r = e - i;
  if (r <= 0) return [];
  let n = Eo(r, t), s = [], a = Math.ceil(i / n) * n;
  for (let o = a; o < e; o += n) {
    let l = new Date(o);
    s.push({
      time: o,
      bold: l.getHours() === 0 && l.getMinutes() === 0
    });
  }
  return s;
}
function Qn(i, e) {
  let t = new Date(i), r = e / te;
  if (r > 88) {
    let a = t.toLocaleString("default", { month: "short" }), o = t.getFullYear();
    return t.getMonth() === 0 ? `${a} ${o}` : a;
  }
  if (r > 35) {
    let a = t.toLocaleString("default", { month: "short" });
    return `${t.getDate()} ${a}`;
  }
  if (r > 7) return `${t.getDate()}/${t.getMonth() + 1}`;
  if (r > 2) return t.toLocaleString("default", { weekday: "short" });
  let n = String(t.getHours()).padStart(2, "0"), s = String(t.getMinutes()).padStart(2, "0");
  return r > 0.5 ? `${n}:${s}` : `${n}:${s}:${String(t.getSeconds()).padStart(2, "0")}`;
}
function Po(i, e) {
  let t = [], r;
  for (let n of i) if (n.time < e.start) r = n;
  else {
    if (n.time > e.end) break;
    t.push(n);
  }
  return r ? [r, ...t] : t;
}
function Ao(i, e) {
  return i.map((t) => ({
    ...t,
    points: Po(t.points, e)
  }));
}
function at(i) {
  return i.valueType === "boolean" ? "group:boolean" : i.scaleGroupKey;
}
function $r(i) {
  return Bi(i);
}
function Io(i, e) {
  let t = at(i);
  if (t === "group:boolean") return t;
  let r = [];
  for (let s of e) {
    let a = $r(s.unit);
    r.includes(a) || r.push(a);
  }
  let n = r.indexOf($r(i.unit));
  return n < 0 || r.length <= 2 || n < 2 ? t : `${t}::unit-graph:${Math.floor(n / 2) + 1}`;
}
function Co(i, e, t) {
  let r = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map();
  for (let s of i) {
    if (s.valueType !== "number" && s.valueType !== "boolean") continue;
    let a = at(s);
    n.set(a, [...n.get(a) ?? [], s]);
  }
  for (let s of e) {
    if (s.valueType !== "number" && s.valueType !== "boolean") continue;
    let a = at(s);
    r.set(a, [...r.get(a) ?? [], s]);
  }
  return [...n.entries()].flatMap(([s, a]) => Ao(r.get(s) ?? a, t));
}
function Do(i, e, t, r = !1, n = 12, s = !0, a = !0) {
  let o = { extendStairToEnd: s }, l = { extendColumnToEnd: s }, c = _o(Co(i, e, t), { autoScaleSplit: a }), d = new Set(c.map((_) => _.graphKey)).size, h = oo(d), p = i.filter((_) => _.valueType !== "number" && _.valueType !== "boolean").length, u = Jn(t.start, t.end, n), m = t.end - t.start;
  return {
    allSeries: i,
    visibleSeries: e,
    timeBounds: t,
    extendStairToEnd: s,
    numericScales: c,
    plotBottom: h,
    chartHeight: xo(h, p),
    numericLines: So(e, c, t, o),
    numericColumns: ko(e, c, t, l),
    segments: Mo(e, h, t),
    heatingAreas: r ? [] : jn(e, c, t),
    yAxisLabels: To(c),
    xAxisLabels: u.map((_) => ({
      x: H(_.time, t),
      label: Qn(_.time, m),
      bold: _.bold
    }))
  };
}
function kr(i) {
  return `${i.time}\0${i.value}`;
}
function Ro(i, e, t) {
  return i.map((r) => `M${H(r.time, e).toFixed(2)},${re(r.value, t).toFixed(2)}h0`).join("");
}
function Oo(i, e, t, r, n) {
  let s = [], a = [];
  for (let o of i) {
    if (o.valueType !== "number" && o.valueType !== "boolean" || o.lineMode === "column") continue;
    let l = Ht(o, e);
    if (!l) continue;
    let c = {
      ...l,
      top: 28,
      height: n
    }, d = qn(Kn(o.points, t, o.lineMode, r), t, 40, 640), { points: h, pathLength: p } = o.lineMode === "line" ? Yn(d, t, c) : Xn(d, t, c);
    if (s.push({
      id: o.id,
      color: o.color,
      points: h,
      pathLength: p,
      lineWidth: o.lineWidth
    }), !o.showPoints) continue;
    let u = new Set(o.points.map((_) => ({
      time: _.time,
      value: Number(_.value)
    })).filter((_) => Number.isFinite(_.value)).map(kr)), m = Ro(d.filter((_) => u.has(kr(_))), t, c);
    m && a.push({
      id: o.id,
      color: o.color,
      path: m,
      radius: o.pointRadius
    });
  }
  return {
    lines: s,
    pointMarkers: a
  };
}
function Lo(i, e, t, r, n) {
  return i.filter((s) => (s.valueType === "number" || s.valueType === "boolean") && s.lineMode === "column").flatMap((s) => {
    let a = Ht(s, e);
    if (!a) return [];
    let o = {
      ...a,
      top: 28,
      height: r
    }, l = re(Vn(o), o);
    return ji(s, t, n.extendColumnToEnd).flatMap((c, d) => {
      let h = Number(c.value);
      if (!Number.isFinite(h)) return [];
      let p = H(c.start, t), u = H(c.end, t), m = re(h, o);
      return [{
        id: `${s.id}:${d}`,
        x: p,
        y: Math.min(m, l),
        width: Math.max(u - p, 1),
        height: Math.max(Math.abs(l - m), 1),
        fill: s.color
      }];
    });
  });
}
function Mr(i, e, t) {
  return i.filter((r) => r.valueType !== "number" && r.valueType !== "boolean").flatMap((r, n) => {
    let s = e + n * 14, a = /* @__PURE__ */ new Map();
    return Gn(r, t).reduce((o, l) => {
      let c = Wn(l.value, r.color, a, n), d = o[o.length - 1];
      return d && d.fill === c && Math.abs(d.end - l.start) < 1 ? d.end = l.end : o.push({
        start: l.start,
        end: l.end,
        fill: c
      }), o;
    }, []).map((o, l) => {
      let c = H(o.start, t), d = Math.max(H(o.end, t) - c, 1);
      return {
        id: `${r.id}:${l}`,
        x: c,
        y: s,
        width: d,
        fill: o.fill
      };
    });
  });
}
function zo(i) {
  return Math.max(2, Math.min(5, Math.floor((i - 10) / Un) + 1));
}
function Tr(i, e) {
  let t = e - 10, r = zo(e), n = Fn(i.min, i.max, r), s = Math.max(Math.abs(i.max - i.min), 1) * 1e-9, a = n.filter((p) => p >= i.min - s && p <= i.max + s), o = a.length > 0 ? a : [i.min, i.max], l = o.length > 1 ? Math.abs(o[1] - o[0]) / (i.max - i.min) * t : t, c = Math.max(1, Math.ceil(Un / Math.max(l, 1e-9))), d = o.filter((p, u) => u % c === 0), h = qi(d);
  return d.map((p) => ({
    y: 33 + t - (p - i.min) / (i.max - i.min) * t,
    value: Zn(p, h)
  }));
}
function Er(i, e, t) {
  let r = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Map();
  return {
    allSeries: i.map((s, a) => {
      let o = to(s.color, r, t * nt.length + a);
      return r.add(io(o)), n.set(s.id, o), o === s.color ? s : {
        ...s,
        color: o
      };
    }),
    visibleSeries: e.map((s) => {
      let a = n.get(s.id);
      return a && a !== s.color ? {
        ...s,
        color: a
      } : s;
    })
  };
}
function Pr(i, e, t, r) {
  return i.filter((n) => {
    let s = at(n), a = e.findIndex((l) => l.keys.includes(s)), o = a < 0 ? e.findIndex((l) => l.entityIds.has(n.entity)) : -1;
    return a === t || o === t || a < 0 && o < 0 && t === 0;
  });
}
function Ho(i, e = 12, t = 180) {
  let r = [], n = i.timeBounds, s = i.allSeries.filter((h) => h.valueType !== "number" && h.valueType !== "boolean"), a = i.visibleSeries.filter((h) => h.valueType !== "number" && h.valueType !== "boolean"), o = n.end - n.start, l = Jn(n.start, n.end, e).map((h) => ({
    x: H(h.time, n),
    label: Qn(h.time, o),
    bold: h.bold
  }));
  if (i.numericScales.length === 0 && s.length > 0) {
    let h = a.length, p = 28 + t + 16 + 6, u = h > 0 ? 22 + h * 14 : 0, m = 28 + t + u + 18, _ = m + (h > 0 ? 0 : 16), x = Er(s, a, 0);
    r.push({
      series: x.visibleSeries,
      allSeries: x.allSeries,
      scales: [],
      graphHeight: t,
      svgHeight: m,
      canvasHeight: _,
      lines: [],
      pointMarkers: [],
      columns: [],
      segments: Mr(x.visibleSeries, p, n),
      yLabels: [],
      rightYLabels: [],
      xLabels: l,
      heatingAreas: []
    });
  }
  let c = [...new Set(i.numericScales.map((h) => h.graphKey))], d = c.map((h) => {
    let p = i.numericScales.filter((_) => _.graphKey === h), u = new Set(p.flatMap((_) => [..._.ids])), m = new Set(i.allSeries.filter((_) => (_.valueType === "number" || _.valueType === "boolean") && u.has(_.id)).map((_) => _.entity));
    return {
      keys: [.../* @__PURE__ */ new Set([h, p[0]?.sourceGraphKey ?? h])],
      entityIds: m
    };
  });
  for (let h = 0; h < c.length; h++) {
    let p = c[h], u = i.numericScales.filter((P) => P.graphKey === p), m = u.find((P) => P.axis === "left") ?? u[0], _ = u.find((P) => P.axis === "right"), x = new Set(u.flatMap((P) => [...P.ids])), $ = u[0]?.sourceGraphKey ?? p, A = i.allSeries.filter((P) => (P.valueType === "number" || P.valueType === "boolean") && at(P) === $), K = A.filter((P) => Io(P, A) === p), U = i.visibleSeries.filter((P) => x.has(P.id)), ue = Pr(a, d, h), N = Pr(s, d, h), ct = [...U, ...ue], se = Er([...K, ...N], ct, h), Ge = se.visibleSeries.filter((P) => P.valueType !== "number" && P.valueType !== "boolean"), J = Ge.length, We = 28 + t + 16 + 6, Bt = J > 0 ? 22 + J * 14 : 0, Te = 28 + t + Bt + 18, qt = Te + (J > 0 ? 0 : 16), b = Tr(m, t), E = _ ? Tr(_, t) : [], I = u.map((P) => ({
      ...P,
      top: 28,
      height: t
    })), O = I.find((P) => P.axis === "left") ?? I[0], G = Oo(se.visibleSeries, I, n, { extendStairToEnd: i.extendStairToEnd }, t);
    r.push({
      series: se.visibleSeries,
      allSeries: se.allSeries,
      scale: O,
      scales: I,
      graphHeight: t,
      svgHeight: Te,
      canvasHeight: qt,
      lines: G.lines,
      pointMarkers: G.pointMarkers,
      columns: Lo(se.visibleSeries, I, n, t, { extendColumnToEnd: i.extendStairToEnd }),
      segments: Mr(Ge, We, n),
      yLabels: b,
      rightYLabels: E,
      xLabels: l,
      heatingAreas: i.heatingAreas.length > 0 ? jn(i.visibleSeries, I, n) : []
    });
  }
  return r;
}
function $e(i) {
  return typeof i == "number" && Number.isInteger(i) && i >= 0 && i <= 20 ? i : void 0;
}
function vi(i) {
  return i.trim() === "" ? void 0 : $e(Number(i));
}
function Ar(i, e, t, r) {
  return $e(r) ?? (!t && e.startsWith("sensor.") ? $e(i?.entities?.[e]?.display_precision) : void 0);
}
var Ir = /* @__PURE__ */ new Map();
function No(i, e) {
  switch (i?.locale?.number_format) {
    case "comma_decimal":
      return "en-US";
    case "decimal_comma":
      return "de";
    case "space_comma":
      return "fr";
    case "quote_decimal":
      return "de-CH";
    case "none":
      return "en-US";
    case "system":
      return;
    default:
      return e ?? i?.locale?.language ?? i?.language;
  }
}
function Fo(i, e, t) {
  let r = $e(e);
  if (typeof i != "number" || !Number.isFinite(i) || r === void 0) return String(i);
  let n = `${t ?? ""}:${r}`, s = Ir.get(n);
  if (!s) {
    let o = {
      minimumFractionDigits: r,
      maximumFractionDigits: r,
      useGrouping: !1
    };
    try {
      s = new Intl.NumberFormat(t, o);
    } catch {
      s = new Intl.NumberFormat("en", o);
    }
    Ir.set(n, s);
  }
  let a = s.format(i);
  return /^-0(?:[.,]0+)?$/.test(a) ? a.slice(1) : a;
}
function Bo(i) {
  let { spanLeft: e, spanRight: t, tooltipWidth: r, containerWidth: n, previous: s } = i, a = 14 + r + 8, o = (c) => t + a + c <= n, l = () => e - a >= 0;
  return s === "left" ? o(32) ? "right" : l() ? "left" : o(0) ? "right" : void 0 : o(0) ? "right" : l() ? "left" : void 0;
}
function qo(i, e, t) {
  return i === "right" ? t + 14 : e - 14;
}
var jo = 0.5;
function Uo(i) {
  return Math.max(170, Math.round(i * jo));
}
function Go(i) {
  let { spanLeft: e, spanRight: t, graphLeft: r, graphWidth: n, tooltipWidth: s, previous: a } = i, o = 14 + s + 8, l = r + n - t >= o, c = e - r >= o, d = (e + t) / 2 - r < n / 2 ? "right" : "left";
  return a === "right" && l ? "right" : a === "left" && c ? "left" : l && c ? d : l ? "right" : c ? "left" : d;
}
function Wo(i, e, t) {
  return i === "right" ? {
    anchorX: e + t - 8,
    anchorEdge: "right"
  } : {
    anchorX: e + 8,
    anchorEdge: "left"
  };
}
function Ko(i, e, t, r) {
  let n = Math.max(t, r - e);
  return Math.min(Math.max(i - e / 2, t), n);
}
var Vo = 240, Xo = 8;
function Zt(i, e, t) {
  return e + (i - 40) / 640 * t;
}
var Yo = class {
  constructor(i) {
    this.tooltip = void 0, this._series = [], this._cacheKey = "", this._timeBounds = {
      start: 0,
      end: 1
    }, this._host = i, i.addController(this);
  }
  hostConnected() {
  }
  hostDisconnected() {
    this._frame !== void 0 && (cancelAnimationFrame(this._frame), this._frame = void 0);
  }
  hostUpdated() {
    if (!this.tooltip) return;
    let i = this._host.renderRoot?.querySelector?.(".tooltip");
    if (!(i instanceof HTMLElement)) return;
    let { height: e, width: t } = i.getBoundingClientRect(), r = this.tooltip.rowCount, n = this._measuredTooltip;
    e <= 0 || t <= 0 || n?.rowCount === r && Math.abs(n.height - e) < 1 && Math.abs(n.width - t) < 1 || (this._measuredTooltip = {
      rowCount: r,
      height: e,
      width: t
    }, this._apply());
  }
  sync(i, e, t, r, n, s) {
    this._timeBounds = n, this._language = s, this._rebuildCache(i, e, t);
  }
  _rebuildCache(i, e, t) {
    let r = JSON.stringify([
      i,
      t,
      this._language,
      e.map((n) => n.points.length)
    ]);
    (this._fetchedRef !== e || this._cacheKey !== r) && (this._fetchedRef = e, this._cacheKey = r, this._series = i.filter((n) => !t.includes(n.id)).flatMap((n) => {
      let s = e.find((a) => a.source.id === n.id);
      return !s || s.points.length === 0 ? [] : [{
        id: n.id,
        label: n.label,
        color: n.color,
        decimals: n.decimals,
        unit: n.unit,
        points: s.points
      }];
    }), this._clear());
  }
  handlePointerMove(i) {
    let e = this._svgPoint(i);
    this._queuePoint(e);
  }
  _queuePoint(i) {
    i ? (this._pendingPoint = i, this._frame === void 0 && (this._frame = requestAnimationFrame(() => {
      this._frame = void 0, this._apply();
    }))) : this._clear();
  }
  handlePointerLeave() {
    this._pendingPoint = void 0, this._clear();
  }
  _clear() {
    this.tooltip !== void 0 && (this.tooltip = void 0, this._host.requestUpdate(), this._emit());
  }
  _apply() {
    let i = this._pendingPoint;
    if (!i) return;
    let e = this._timeAt(i.x), t = this._series.filter((m) => i.activeIds.has(m.id)), r = this._nearestPoint(t, e);
    if (!r) {
      this.tooltip !== void 0 && (this.tooltip = void 0, this._host.requestUpdate(), this._emit());
      return;
    }
    let n = r.time, s = t.flatMap((m) => {
      let _ = this._pointAtOrBefore(m.points, n);
      return _ ? [{
        label: m.label,
        color: m.color,
        value: Fo(_.value, m.decimals, this._language),
        unit: m.unit
      }] : [];
    }), a = s.length, o = this._tooltipHeight(a), l = H(n, this._timeBounds), { placement: c, anchorX: d, anchorEdge: h, y: p } = this._layout(i, l, o);
    if (s.length === 0) {
      this.tooltip !== void 0 && (this.tooltip = void 0, this._host.requestUpdate(), this._emit());
      return;
    }
    if (this.tooltip?.time === n && this.tooltip.activeLeft === i.activeLeft && this.tooltip.activeTop === i.activeTop && this.tooltip.activeWidth === i.activeWidth && this.tooltip.activeHeight === i.activeHeight && this.tooltip.activeKey === i.activeKey && Math.abs(this.tooltip.tooltipX - Math.min(Math.max(i.x, 120), 600)) < 1 && Math.abs(this.tooltip.y - p) < 1 && Math.abs(this.tooltip.anchorX - d) < 1 && this.tooltip.anchorEdge === h && this.tooltip.touch === i.touchLike && this.tooltip.placement === c && this.tooltip.rowCount === a) return;
    let u = Math.min(Math.max(i.x, 120), 600);
    this.tooltip = {
      x: l,
      tooltipX: u,
      y: p,
      anchorX: d,
      anchorEdge: h,
      touch: i.touchLike,
      placement: c,
      rowCount: a,
      activeLeft: i.activeLeft,
      activeTop: i.activeTop,
      activeWidth: i.activeWidth,
      activeHeight: i.activeHeight,
      activeKey: i.activeKey,
      time: n,
      values: s
    }, this._host.requestUpdate(), this._emit();
  }
  _layout(i, e, t) {
    let r = Zt(e, i.activeLeft, i.activeWidth), n = Math.min(i.left, r), s = Math.max(i.left, r), a = this.tooltip?.placement, o = a === "left" || a === "right" ? a : void 0;
    if (i.touchLike) {
      let d = Go({
        spanLeft: n,
        spanRight: s,
        graphLeft: i.activeLeft,
        graphWidth: i.activeWidth,
        tooltipWidth: this._tooltipWidth(),
        previous: o
      }), h = this._minTooltipTop(i), p = Math.max(h, this._maxTooltipBottom(i) - t);
      return {
        placement: d,
        ...Wo(d, i.activeLeft, i.activeWidth),
        y: Math.min(Math.max(i.activeTop + Xo, h), p)
      };
    }
    let l = Bo({
      spanLeft: n,
      spanRight: s,
      tooltipWidth: this._tooltipWidth(),
      containerWidth: i.containerWidth,
      previous: o
    });
    if (l) return {
      placement: l,
      anchorX: qo(l, n, s),
      anchorEdge: l === "right" ? "left" : "right",
      y: Ko(i.y, t, this._minTooltipTop(i), this._maxTooltipBottom(i))
    };
    let c = this._placement(i, t);
    return {
      placement: c,
      anchorX: i.left,
      anchorEdge: "left",
      y: this._tooltipY(i, c, t)
    };
  }
  _placement(i, e) {
    let t = i.activeTop + i.activeHeight - i.y < 120 ? "above" : "below", r = this._minTooltipTop(i), n = this._maxTooltipBottom(i), s = this._tooltipAnchorY(i) - e - 10, a = this._tooltipAnchorY(i) + e + 10, o = s >= r, l = a <= n;
    return t === "above" && o ? "above" : t === "below" && l ? "below" : o ? "above" : l ? "below" : this._tooltipAnchorY(i) - r >= n - this._tooltipAnchorY(i) ? "above" : "below";
  }
  _tooltipY(i, e, t) {
    let r = e === "above" ? this._tooltipAnchorY(i) - t - 10 : this._tooltipAnchorY(i) + 10, n = this._minTooltipTop(i), s = Math.max(n, this._maxTooltipBottom(i) - t);
    return Math.min(Math.max(r, n), s);
  }
  _tooltipAnchorY(i) {
    return Math.min(Math.max(i.y, i.activeTop + 28), i.activeTop + i.activeHeight - 28);
  }
  _tooltipHeight(i) {
    return this._measuredTooltip?.rowCount === i ? this._measuredTooltip.height : 34 + i * 18;
  }
  _tooltipWidth() {
    return this._measuredTooltip?.width ?? Vo;
  }
  _minTooltipTop(i) {
    return Math.max(8, i.viewportTop + 8);
  }
  _maxTooltipBottom(i) {
    return Math.max(this._minTooltipTop(i) + 40, i.viewportBottom - 8);
  }
  _emit() {
    this._host.dispatchEvent(new CustomEvent("tooltip-changed", {
      detail: this.tooltip ? {
        time: this.tooltip.time,
        values: this.tooltip.values
      } : null,
      bubbles: !0,
      composed: !0
    }));
  }
  _nearest(i, e) {
    if (i.length === 0) return;
    let t = 0, r = i.length - 1;
    for (; t < r; ) {
      let a = Math.floor((t + r) / 2);
      i[a].time < e ? t = a + 1 : r = a;
    }
    let n = i[t], s = t > 0 ? i[t - 1] : void 0;
    return s && Math.abs(s.time - e) < Math.abs(n.time - e) ? s : n;
  }
  _nearestPoint(i, e) {
    let t, r = 1 / 0;
    for (let n of i) {
      let s = this._nearest(n.points, e);
      if (!s) continue;
      let a = Math.abs(s.time - e);
      a < r && (t = s, r = a);
    }
    return t;
  }
  _pointAtOrBefore(i, e) {
    if (i.length === 0) return;
    let t = 0, r = i.length - 1;
    for (; t < r; ) {
      let n = Math.ceil((t + r) / 2);
      i[n].time <= e ? t = n : r = n - 1;
    }
    return i[t].time <= e ? i[t] : void 0;
  }
  _timeAt(i) {
    let e = Math.min(Math.max((i - 40) / 640, 0), 1);
    return this._timeBounds.start + e * (this._timeBounds.end - this._timeBounds.start);
  }
  _svgPoint(i, e = i.currentTarget) {
    if (!(e instanceof Element)) return;
    let t = i.composedPath().find((c) => c instanceof HTMLElement && c.classList.contains("graph-canvas"));
    if (!t) return;
    let r = new Set((t.dataset.seriesIds ?? "").split("|").filter((c) => c !== ""));
    if (r.size === 0) return;
    let n = e.getBoundingClientRect(), s = t.getBoundingClientRect(), a = window.innerHeight || document.documentElement.clientHeight || n.height;
    if (i.clientX < s.left || i.clientX > s.right || i.clientY < s.top || i.clientY > s.bottom) return;
    let o = s.left - n.left, l = s.top - n.top;
    return {
      x: 40 + (i.clientX - s.left) / s.width * 640,
      y: i.clientY - n.top,
      left: i.clientX - n.left,
      containerWidth: n.width,
      viewportTop: Math.max(0, -n.top),
      viewportBottom: Math.min(n.height, a - n.top),
      activeLeft: o,
      activeTop: l,
      activeWidth: s.width,
      activeHeight: s.height,
      activeIds: r,
      activeKey: [...r].join("|"),
      touchLike: i.pointerType === "touch" || window.matchMedia("(hover: none) and (pointer: coarse)").matches
    };
  }
  renderTooltip() {
    if (!this.tooltip) return f;
    let { placement: i, activeLeft: e, activeWidth: t } = this.tooltip, r = Zt(this.tooltip.x, e, t), n = Zt(this.tooltip.tooltipX, e, t), { anchorEdge: s, touch: a } = this.tooltip, o = a ? `max-width:min(${Uo(t)}px,calc(100% - 16px));` : "", l = i === "left" || i === "right" ? `left:${this.tooltip.anchorX.toFixed(1)}px;top:${this.tooltip.y.toFixed(1)}px;transform:${s === "right" ? "translateX(-100%)" : "none"};${o}` : `left:clamp(150px,${n.toFixed(1)}px,calc(100% - 150px));top:${this.tooltip.y.toFixed(1)}px;transform:translateX(-50%);`;
    return g`
      <div class="tooltip-axis-pointer" style=${`left:${r.toFixed(1)}px;top:${this.tooltip.activeTop.toFixed(1)}px;height:${this.tooltip.activeHeight.toFixed(1)}px;`}></div>
      <div
        class="tooltip"
        data-placement=${i}
        ?data-touch=${a}
        style=${l}
      >
        <div class="tooltip-time">${new Date(this.tooltip.time).toLocaleString()}</div>
        ${this.tooltip.values.map((c) => g`
            <div class="tooltip-row">
              <span class="tooltip-dot" style=${`background:${c.color}`}></span>
              ${a ? f : g`<span class="tooltip-label">${c.label}</span>`}
              <span>${c.unit ? `${c.value} ${c.unit}` : c.value}</span>
            </div>
          `)}
      </div>
    `;
  }
}, Zo = "temperature";
function Jo(i) {
  return i.join(".");
}
function es(i) {
  return i?.toLowerCase() === Zo;
}
function ts(i, e) {
  if (!i || !e) return;
  let t = e[Jo(i)];
  return typeof t == "string" && t !== "" ? t : void 0;
}
function Qo(i) {
  return {
    id: i.id,
    kind: i.attribute ? "entity_attribute" : "entity_state",
    entityId: i.entity,
    label: i.label,
    path: i.attribute,
    valueType: i.valueType,
    unit: i.unit,
    decimals: i.decimals,
    multiplier: i.multiplier,
    scalePreference: i.scalePreference
  };
}
var el = 24, Cr = "2.5", kt = 2.5, tl = [
  "current_temperature",
  "temperature",
  "hvac_action"
];
function il(i) {
  return i.scaleMode === "manual" && (i.scaleMin !== void 0 || i.scaleMax !== void 0);
}
function Dr(i) {
  return /* @__PURE__ */ new Date(Math.floor(i.getTime() / 1e3) * 1e3);
}
function rl(i) {
  if (i !== void 0) return Array.isArray(i) ? i : i.split(".");
}
function bi(i) {
  return i === "line" || i === "column" ? i : "stair";
}
function wi(i) {
  return typeof i == "number" ? Number.isFinite(i) && i >= 0 ? String(i) : Cr : typeof i == "string" && i.trim() !== "" ? i.trim() : Cr;
}
function is(i) {
  return typeof i != "number" || !Number.isFinite(i) || i <= 0 ? kt : Math.min(8, Math.max(1, i));
}
function nl(i) {
  return i === "primary" || i === "secondary" ? i : "auto";
}
function rs(i, e) {
  return e ? `attr:${i}:${e.join(".")}` : `state:${i}`;
}
function sl(i) {
  return i[i.length - 1] ?? "";
}
function ns(i, e, t) {
  let r = i?.states[e];
  return r ? t ? je(r, t)?.valueType ?? "string" : Se(r)?.valueType ?? "string" : "number";
}
function al(i, e, t) {
  let r = i?.states[e];
  return !r || Lt(t ? t.reduce((n, s) => typeof n == "object" && n ? n[s] : void 0, r.attributes) : r.state);
}
function ol(i) {
  let e = typeof i.unit == "string" && i.unit.trim() !== "", t = typeof i.scaleMin == "number" && Number.isFinite(i.scaleMin) || typeof i.scaleMax == "number" && Number.isFinite(i.scaleMax);
  return e || t;
}
function ll(i, e, t, r) {
  if (r) return r;
  if (t) return sl(t);
  let n = i?.states[e]?.attributes.friendly_name;
  return typeof n == "string" && n !== "" ? n : e;
}
function cl(i, e, t, r, n) {
  if (r !== void 0) return r || void 0;
  if (t) return ts(t, n);
  let s = i?.states[e]?.attributes.unit_of_measurement;
  return typeof s == "string" && s !== "" ? s : void 0;
}
function Ui(i, e, t, r) {
  return t ? `group:${t}` : r === "number" && e ? `unit:${e}` : `series:${i}`;
}
function ss(i, e) {
  let t = e?.length === 1 ? e[0] : void 0;
  return i.startsWith("climate.") && (t === "current_temperature" || t === "temperature");
}
function dl(i) {
  return ss(i.entity, i.attribute);
}
function ul(i, e, t, r, n, s) {
  let a = rl(i.attribute), o = rs(i.entity, a), l = ns(t, i.entity, a), c = al(t, i.entity, a) && ol(i) ? "number" : l, d = cl(t, i.entity, a, i.unit, r), h = i.group ?? i.scaleGroup ?? (ss(i.entity, a) ? "temperature" : void 0);
  return {
    id: o,
    entity: i.entity,
    attribute: a,
    forced: i.forced ?? !0,
    label: ll(t, i.entity, a, i.label),
    color: i.color ?? st(e),
    unit: d,
    decimals: $e(i.decimals),
    multiplier: zt(i.multiplier),
    scaleGroupKey: Ui(o, d, h, c),
    scaleMode: i.scaleMode ?? "auto",
    scaleMin: i.scaleMin,
    scaleMax: i.scaleMax,
    scalePreference: nl(i.scalePreference),
    lineMode: bi(i.lineMode ?? n),
    lineWidth: wi(i.lineWidth ?? s),
    showPoints: i.showPoints === !0,
    pointRadius: is(i.pointRadius),
    valueType: c
  };
}
function hl(i, e, t, r, n) {
  let s = t?.states[i];
  if (!s) {
    let o = `state:${i}`;
    return {
      id: o,
      entity: i,
      forced: !0,
      label: i,
      color: st(e),
      scaleGroupKey: `series:${o}`,
      scaleMode: "auto",
      scalePreference: "auto",
      lineMode: bi(r),
      lineWidth: wi(n),
      showPoints: !1,
      pointRadius: kt,
      valueType: "number"
    };
  }
  let a = Se(s);
  if (a) return {
    id: a.id,
    entity: i,
    forced: !0,
    label: a.label,
    color: st(e),
    unit: a.unit,
    scaleGroupKey: Ui(a.id, a.unit, void 0, a.valueType),
    scaleMode: "auto",
    scalePreference: "auto",
    lineMode: bi(r),
    lineWidth: wi(n),
    showPoints: !1,
    pointRadius: kt,
    valueType: a.valueType
  };
}
function pl(i, e) {
  let t = e?.states[i]?.attributes, r = t?.temperature_unit;
  if (typeof r == "string" && r !== "") return r;
  let n = t?.unit_of_measurement;
  if (typeof n == "string" && n !== "") return n;
  let s = e?.config?.unit_system?.temperature;
  return typeof s == "string" && s !== "" ? s : void 0;
}
function gl(i, e, t) {
  if (i.attribute || !i.entity.startsWith("climate.") || !t?.states[i.entity]) return [i];
  let r = pl(i.entity, t), n = i.scaleGroupKey.startsWith("group:") ? i.scaleGroupKey.slice(6) : void 0;
  return [i, ...tl.map((s) => {
    let a = [s], o = rs(i.entity, a), l = ns(t, i.entity, a), c = Fi[s] ?? st(e()), d = s === "current_temperature" || s === "temperature" ? r : void 0, h = s === "hvac_action" ? void 0 : n ?? "temperature";
    return {
      id: o,
      entity: i.entity,
      attribute: a,
      forced: i.forced,
      label: s,
      color: c,
      unit: d,
      scaleGroupKey: Ui(o, d, h, l),
      scaleMode: "auto",
      scalePreference: i.scalePreference,
      lineMode: i.lineMode,
      lineWidth: i.lineWidth,
      showPoints: i.showPoints,
      pointRadius: i.pointRadius,
      valueType: l
    };
  })];
}
function ml(i) {
  return i.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && Y(e.unit))?.unit ?? i.find((e) => e.unit && Y(e.unit))?.unit;
}
function fl(i) {
  let e = ml(i), t = i.some((r) => r.scaleGroupKey === "group:temperature");
  return i.map((r) => {
    let n = es(r.unit), s = dl(r), a = e && (n || be(r.unit, e) || r.unit === void 0 && s) ? e : r.unit, o = r.scaleGroupKey;
    if (a && o.startsWith("unit:")) {
      let l = o.slice(5);
      (n && l === "temperature" || be(l, a)) && (o = `unit:${a}`);
    }
    return t && r.valueType === "number" && a && Y(a) && o.startsWith("unit:") && !il(r) && (o = "group:temperature"), a !== r.unit || o !== r.scaleGroupKey ? {
      ...r,
      unit: a,
      scaleGroupKey: o
    } : r;
  });
}
function _l(i) {
  let { config: e, hass: t } = i, r = i.attributeUnits ?? e?.attributeUnits, n = e?.endDate ?? i.endDate ?? /* @__PURE__ */ new Date(), s = e?.hours ?? i.hours ?? el, a = e?.startDate ?? i.startDate ?? /* @__PURE__ */ new Date(n.getTime() - s * 36e5), o = e?.lineMode ?? i.lineMode, l = e?.lineWidth ?? i.lineWidth, c;
  c = e?.series && e.series.length > 0 ? e.series.map((h, p) => ul(h, p, t, r, o, l)) : (e?.defaultEntities ?? i.entities ?? []).map((h, p) => hl(h, p, t, o, l)).filter((h) => h !== void 0);
  let d = c.length;
  return c = c.flatMap((h) => gl(h, () => d++, t)), c = fl(c), {
    startDate: Dr(a),
    endDate: Dr(n),
    showDatePicker: e?.showDatePicker ?? i.showDatePicker ?? !1,
    showEntityPicker: e?.showEntityPicker ?? i.showEntityPicker ?? !1,
    showLegend: e?.showLegend ?? i.showLegend ?? !0,
    showTooltip: e?.showTooltip ?? i.showTooltip ?? !0,
    showGrid: e?.showGrid ?? i.showGrid ?? !0,
    showScale: e?.showScale ?? i.showScale ?? !0,
    autoScaleSplit: e?.autoScaleSplit ?? i.autoScaleSplit ?? !0,
    width: e?.width ?? i.width ?? "100%",
    height: e?.height ?? i.height,
    backgroundColor: e?.backgroundColor ?? i.backgroundColor,
    title: e?.title ?? i.title,
    titleFontFamily: e?.titleFontFamily ?? i.titleFontFamily,
    titleFontSize: e?.titleFontSize ?? i.titleFontSize,
    titleColor: e?.titleColor ?? i.titleColor,
    language: i.language ?? t?.locale?.language ?? t?.language,
    series: c,
    disableClimateOverlay: e?.disableClimateOverlay ?? !1
  };
}
var yl = {
  loading: "ui.common.loading",
  empty: "ui.components.history_charts.no_history_found",
  error: "ui.components.history_charts.error",
  add_target: "ui.components.target-picker.add_target",
  attributes: "ui.dialogs.more_info_control.attributes",
  back: "ui.common.back",
  done: "ui.common.done",
  search_entity: "ui.components.entity.entity-picker.search"
}, Rr = {
  en: {
    decimals: "Decimals",
    select_attributes: "Select attributes",
    no_series: "No series configured",
    no_entity_selected: "No entity selected",
    error_timeout: "The request timed out. Please try again.",
    tools: "Tools",
    view_range: "View range",
    reset_zoom: "Reset zoom",
    line_mode: "Display mode",
    mode_stair: "Stair",
    mode_line: "Line",
    mode_column: "Columns",
    export_data: "Export",
    import_data: "Import",
    done: "Done",
    search_entity: "Search entity",
    search_attributes: "Search attributes",
    attribute_unit: "Unit",
    attribute_unit_placeholder: "Auto",
    group: "Group",
    group_placeholder: "Default",
    no_matching_attributes: "No matching attributes",
    attribute_results_limited: "Showing first 50 matches"
  },
  fr: {
    decimals: "Décimales",
    select_attributes: "Sélectionner les attributs",
    no_series: "Aucune série configurée",
    no_entity_selected: "Aucune entité sélectionnée",
    error_timeout: "La requête a expiré. Veuillez réessayer.",
    tools: "Outils",
    view_range: "Plage affichée",
    reset_zoom: "Réinitialiser le zoom",
    line_mode: "Mode d'affichage",
    mode_stair: "Escalier",
    mode_line: "Ligne",
    mode_column: "Colonnes",
    export_data: "Exporter",
    import_data: "Importer",
    done: "Terminé",
    search_entity: "Rechercher une entité",
    search_attributes: "Rechercher des attributs",
    attribute_unit: "Unité",
    attribute_unit_placeholder: "Auto",
    group: "Groupe",
    group_placeholder: "Défaut",
    no_matching_attributes: "Aucun attribut correspondant",
    attribute_results_limited: "50 premiers résultats affichés"
  },
  cs: {
    decimals: "Desetinná místa",
    select_attributes: "Vybrat atributy",
    no_series: "Není nakonfigurována žádná série",
    no_entity_selected: "Nebyla vybrána žádná entita",
    error_timeout: "Požadavek vypršel. Zkuste to prosím znovu.",
    tools: "Nástroje",
    view_range: "Rozsah zobrazení",
    reset_zoom: "Obnovit přiblížení",
    line_mode: "Režim zobrazení",
    mode_stair: "Schody",
    mode_line: "Čára",
    mode_column: "Sloupce",
    export_data: "Exportovat",
    import_data: "Importovat",
    search_attributes: "Hledat atributy",
    no_matching_attributes: "Žádné odpovídající atributy",
    attribute_results_limited: "Zobrazuje se prvních 50 shod"
  },
  de: {
    decimals: "Dezimalstellen",
    select_attributes: "Attribute auswählen",
    no_series: "Keine Serie konfiguriert",
    no_entity_selected: "Keine Entität ausgewählt",
    error_timeout: "Die Anfrage ist abgelaufen. Bitte erneut versuchen.",
    tools: "Werkzeuge",
    view_range: "Anzeigebereich",
    reset_zoom: "Zoom zurücksetzen",
    line_mode: "Anzeigemodus",
    mode_stair: "Stufen",
    mode_line: "Linie",
    mode_column: "Spalten",
    export_data: "Exportieren",
    import_data: "Importieren",
    done: "Fertig",
    search_entity: "Entität suchen",
    search_attributes: "Attribute suchen",
    attribute_unit: "Einheit",
    attribute_unit_placeholder: "Auto",
    group: "Gruppe",
    group_placeholder: "Standard",
    no_matching_attributes: "Keine passenden Attribute",
    attribute_results_limited: "Die ersten 50 Treffer werden angezeigt"
  },
  el: {
    decimals: "Δεκαδικά ψηφία",
    select_attributes: "Επιλογή χαρακτηριστικών",
    no_series: "Δεν έχει ρυθμιστεί σειρά",
    no_entity_selected: "Δεν έχει επιλεγεί οντότητα",
    error_timeout: "Το αίτημα έληξε χρονικά. Παρακαλώ δοκιμάστε ξανά.",
    tools: "Εργαλεία",
    view_range: "Εύρος προβολής",
    reset_zoom: "Επαναφορά ζουμ",
    line_mode: "Λειτουργία εμφάνισης",
    mode_stair: "Σκάλα",
    mode_line: "Γραμμή",
    mode_column: "Στήλες",
    export_data: "Εξαγωγή",
    import_data: "Εισαγωγή",
    done: "Τέλος",
    search_entity: "Αναζήτηση οντότητας",
    search_attributes: "Αναζήτηση χαρακτηριστικών",
    attribute_unit: "Μονάδα",
    attribute_unit_placeholder: "Αυτόματο",
    group: "Ομάδα",
    group_placeholder: "Προεπιλογή",
    no_matching_attributes: "Δεν βρέθηκαν χαρακτηριστικά",
    attribute_results_limited: "Εμφανίζονται οι πρώτες 50 αντιστοιχίες"
  },
  it: {
    decimals: "Decimali",
    select_attributes: "Seleziona attributi",
    no_series: "Nessuna serie configurata",
    no_entity_selected: "Nessuna entità selezionata",
    error_timeout: "La richiesta è scaduta. Riprova.",
    tools: "Strumenti",
    view_range: "Intervallo visualizzato",
    reset_zoom: "Reimposta zoom",
    line_mode: "Modalità di visualizzazione",
    mode_stair: "Gradini",
    mode_line: "Linea",
    mode_column: "Colonne",
    export_data: "Esporta",
    import_data: "Importa",
    done: "Fatto",
    search_entity: "Cerca entità",
    search_attributes: "Cerca attributi",
    attribute_unit: "Unità",
    attribute_unit_placeholder: "Auto",
    group: "Gruppo",
    group_placeholder: "Predefinito",
    no_matching_attributes: "Nessun attributo corrispondente",
    attribute_results_limited: "Mostrate le prime 50 corrispondenze"
  },
  pl: {
    decimals: "Miejsca dziesiętne",
    select_attributes: "Wybierz atrybuty",
    no_series: "Nie skonfigurowano serii",
    no_entity_selected: "Nie wybrano encji",
    error_timeout: "Upłynął limit czasu żądania. Spróbuj ponownie.",
    tools: "Narzędzia",
    view_range: "Zakres widoku",
    reset_zoom: "Resetuj powiększenie",
    line_mode: "Tryb wyświetlania",
    mode_stair: "Schodkowy",
    mode_line: "Linia",
    mode_column: "Kolumny",
    export_data: "Eksportuj",
    import_data: "Importuj",
    done: "Gotowe",
    search_entity: "Wyszukaj encję",
    search_attributes: "Szukaj atrybutów",
    attribute_unit: "Jednostka",
    attribute_unit_placeholder: "Auto",
    group: "Grupa",
    group_placeholder: "Domyślny",
    no_matching_attributes: "Brak pasujących atrybutów",
    attribute_results_limited: "Pokazano pierwsze 50 wyników"
  },
  ru: {
    decimals: "Знаки после запятой",
    select_attributes: "Выбрать атрибуты",
    no_series: "Серии не настроены",
    no_entity_selected: "Сущность не выбрана",
    error_timeout: "Время ожидания запроса истекло. Повторите попытку.",
    tools: "Инструменты",
    view_range: "Диапазон просмотра",
    reset_zoom: "Сбросить масштаб",
    line_mode: "Режим отображения",
    mode_stair: "Ступени",
    mode_line: "Линия",
    mode_column: "Столбцы",
    export_data: "Экспорт",
    import_data: "Импорт",
    done: "Готово",
    search_entity: "Поиск сущности",
    search_attributes: "Поиск атрибутов",
    attribute_unit: "Единица",
    attribute_unit_placeholder: "Авто",
    group: "Группа",
    group_placeholder: "По умолчанию",
    no_matching_attributes: "Подходящие атрибуты не найдены",
    attribute_results_limited: "Показаны первые 50 совпадений"
  },
  sk: {
    decimals: "Desatinné miesta",
    select_attributes: "Vybrať atribúty",
    no_series: "Nie je nakonfigurovaná žiadna séria",
    no_entity_selected: "Nie je vybraná žiadna entita",
    error_timeout: "Časový limit požiadavky vypršal. Skúste to znova.",
    tools: "Nástroje",
    view_range: "Rozsah zobrazenia",
    reset_zoom: "Obnoviť priblíženie",
    line_mode: "Režim zobrazenia",
    mode_stair: "Schody",
    mode_line: "Čiara",
    mode_column: "Stĺpce",
    export_data: "Exportovať",
    import_data: "Importovať",
    done: "Hotovo",
    search_entity: "Hľadať entitu",
    search_attributes: "Hľadať atribúty",
    attribute_unit: "Jednotka",
    attribute_unit_placeholder: "Auto",
    group: "Skupina",
    group_placeholder: "Predvolené",
    no_matching_attributes: "Žiadne zodpovedajúce atribúty",
    attribute_results_limited: "Zobrazuje sa prvých 50 zhôd"
  }
};
function M(i, e) {
  let t = yl[e];
  if (t && i?.localize) {
    let r = i.localize(t);
    if (r) return r;
  }
  return Rr[i?.locale?.language?.split("-")[0] ?? i?.language?.split("-")[0] ?? "en"]?.[e] ?? Rr.en?.[e] ?? e;
}
var as = ke`
  :host {
    display: flex;
    flex-direction: column;
    container-type: inline-size;
    isolation: isolate;
    min-height: var(--better-history-min-height, 360px);
    font-family: var(--better-history-font-family, inherit);
    user-select: none;
    -webkit-user-select: none;
  }

  .root {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    user-select: none;
    -webkit-user-select: none;
  }

  .chart-layout {
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }

  .chart-layout > .chart-area {
    grid-row: 1;
    grid-column: 1;
    min-height: 0;
    min-width: 0;
  }

  .surface-header {
    grid-row: 1;
    grid-column: 1;
    z-index: 3;
    align-self: start;
    pointer-events: none;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0 calc(40 / 720 * 100%) 0;
    padding: 7px 8px;
    background: color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 95%, var(--primary-text-color, #fff) 5%);
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    border-radius: var(--better-history-radius, 8px);
    box-sizing: border-box;
  }

  .surface-header > * {
    pointer-events: auto;
  }

  .surface-header:empty {
    display: none;
  }

  .surface-header .controls-bar,
  .surface-header .tools-panel {
    margin: 0;
  }

  .surface-header .tools-panel {
    position: static;
    top: auto;
    z-index: auto;
    background: none;
    border: 0;
    border-radius: 0;
    padding: 0;
  }

  .graph-title {
    margin: 0 0 8px;
    color: var(--better-history-title-color, var(--primary-text-color, inherit));
    font-family: var(--better-history-title-font-family, inherit);
    font-size: var(--better-history-title-font-size, var(--ha-font-size-xl, 20px));
    font-weight: 500;
    line-height: 1.25;
  }

  .chart-area {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .chart-surface {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    position: relative;
    overflow-y: var(--better-history-surface-overflow-y, auto);
    padding: 16px;
    padding-top: var(--better-history-surface-header-offset, 16px);
    flex: 1;
    min-height: 0;
  }

  svg {
    width: 100%;
    display: block;
    touch-action: pan-y;
  }

  .axis {
    stroke: var(--better-history-border-color, var(--divider-color, #444));
    stroke-width: 1;
  }

  .axis.tick {
    stroke-width: 1;
  }

  .grid-line {
    stroke: var(--better-history-border-color, var(--divider-color, #444));
    stroke-width: 1;
    opacity: 0.45;
    vector-effect: non-scaling-stroke;
  }

  .x-axis-label {
    position: absolute;
    font-size: 11px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-family: inherit;
    white-space: nowrap;
    pointer-events: none;
    transform: translateX(-50%);
    box-sizing: border-box;
    line-height: 1;
  }

  .x-axis-label--bold {
    font-weight: 600;
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
  }

  .graph-separator {
    stroke: var(--better-history-border-color, var(--divider-color, #444));
    stroke-width: 1.2;
    stroke-dasharray: 3 5;
    opacity: 0.64;
  }

  .line {
    fill: none;
    stroke-width: var(--better-history-line-width, 2.5);
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }

  .point-markers {
    fill: none;
    stroke-width: var(--better-history-point-diameter, 5);
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }

  .column {
    opacity: 0.62;
    vector-effect: non-scaling-stroke;
  }

  .segment {
    opacity: 0.7;
  }

  .segment-border {
    stroke-width: 1.5;
    stroke-opacity: 0.6;
    vector-effect: non-scaling-stroke;
  }

  .climate-heating-area {
    fill: var(--better-history-accent-color, var(--accent-color, #ff9800));
    opacity: 0.22;
  }

  .y-axis-label {
    position: absolute;
    font-size: 11px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    transform: translateY(-50%);
    white-space: nowrap;
    pointer-events: none;
    box-sizing: border-box;
    line-height: 1;
    z-index: 1;
  }

  .y-axis-label--left,
  .y-axis-label--right {
    width: 100%;
  }

  .y-axis-label--left {
    right: 0;
    padding-right: var(--axis-label-gap);
    text-align: right;
  }

  .y-axis-label--right {
    left: 0;
    padding-left: var(--axis-label-gap);
    text-align: left;
  }

  .tooltip-axis-pointer {
    position: absolute;
    top: 0;
    width: 0;
    border-left: 1px dashed var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    opacity: 0.9;
    pointer-events: none;
    transform: translateX(-0.5px);
    z-index: 2;
  }

  .chart-graphs {
    display: flex;
    flex-direction: column;
    gap: 0;
    position: relative;
    contain: layout;
  }

  .graph-section {
    display: flex;
    flex-direction: column;
  }

  .graph-row {
    --axis-label-gap: 5px;
    display: grid;
    grid-template-columns: var(--axis-left-gutter, 0px) minmax(0, 1fr) var(--axis-right-gutter, 0px);
    min-width: 0;
  }

  .axis-labels {
    min-width: 0;
    position: relative;
  }

  .axis-color-dots {
    position: absolute;
    display: flex;
    gap: 0;
    min-width: 20px;
    min-height: 24px;
    align-items: center;
    padding: 12px 14px;
    border-radius: 14px;
    pointer-events: auto;
    z-index: 2;
  }

  .axis-color-dots--left {
    right: calc(var(--axis-label-gap) * -1 - 14px);
    justify-content: flex-end;
  }

  .axis-color-dots--right {
    left: calc(var(--axis-label-gap) * -1 - 14px);
    justify-content: flex-start;
  }

  .axis-color-dot-hit {
    position: relative;
    display: inline-flex;
    width: 10px;
    height: 24px;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    flex: 0 0 auto;
  }

  .axis-color-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 70%, transparent);
    transition: transform 120ms ease, box-shadow 120ms ease, opacity 120ms ease;
  }

  .axis-color-dot-hit[draggable="true"] {
    cursor: grab;
    touch-action: none;
    -webkit-touch-callout: none;
  }

  .axis-color-dot-hit[draggable="true"]:hover .axis-color-dot {
    transform: scale(1.85);
    box-shadow:
      0 0 0 1px color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 70%, transparent),
      0 0 0 4px color-mix(in srgb, currentColor 14%, transparent);
  }

  .axis-color-dot-hit[draggable="false"] {
    cursor: default;
  }

  .axis-color-dot-hit[dragging] {
    cursor: grabbing;
    opacity: 0.65;
  }

  .axis-color-dot-hit[dragging] .axis-color-dot {
    transform: scale(1.85);
  }

  .axis-drop-preview {
    display: inline-flex;
    width: 7px;
    height: 7px;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    flex: 0 0 auto;
    pointer-events: none;
    animation: axis-drop-preview-in 120ms ease-out;
  }

  .axis-drop-preview .axis-color-dot {
    opacity: 0.95;
  }

  @keyframes axis-drop-preview-in {
    from {
      opacity: 0;
      transform: translateX(var(--axis-drop-preview-offset, 0)) scale(0.75);
    }
    to {
      opacity: 1;
      transform: translateX(0) scale(1);
    }
  }

  .axis-color-dots--left {
    --axis-drop-preview-offset: 6px;
  }

  .axis-color-dots--right {
    --axis-drop-preview-offset: -6px;
  }

  .axis-touch-drag-preview {
    display: none;
    position: fixed;
    pointer-events: none;
    z-index: 200;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    box-shadow:
      0 0 0 2px color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 80%, transparent),
      0 2px 8px rgb(0 0 0 / 30%);
  }

  @media (pointer: coarse) {
    .axis-color-dots {
      gap: 0;
      padding-inline: 18px;
    }

    .axis-color-dot-hit {
      width: 12px;
      height: 24px;
    }

    .axis-color-dot {
      width: 9px;
      height: 9px;
    }
  }

  .graph-canvas {
    min-width: 0;
    position: relative;
    overflow: hidden;
    touch-action: pan-y;
  }

  .chart-graphs[zoomed] .graph-canvas {
    cursor: grab;
  }

  .graph-canvas[graph-dragging] {
    cursor: grabbing;
  }

  .graph-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 3px calc(40 / 720 * 100%) 0;
    padding: 0 6px 8px 6px;
    font-size: 12px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    box-sizing: border-box;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    border: 0;
    background: transparent;
    color: inherit;
    padding: 0;
    font: inherit;
    cursor: pointer;
  }

  .legend-item[hidden-series] {
    opacity: 0.38;
  }

  .swatch {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex: 0 0 auto;
    box-sizing: border-box;
  }

  .legend-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 160px;
  }

  .tooltip {
    position: absolute;
    z-index: 2;
    min-width: 170px;
    width: max-content;
    max-width: min(300px, calc(100% - 16px));
    padding: 8px;
    border-radius: var(--better-history-radius, 8px);
    background: color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 88%, #000 12%);
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    box-shadow: 0 8px 20px rgb(0 0 0 / 28%);
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    font-size: 12px;
    pointer-events: none;
    box-sizing: border-box;
    transition: left 90ms ease-out, top 90ms ease-out;
    will-change: left, top, transform;
  }

  /* Beside the cursor the tooltip may switch sides; sliding across the cursor would look broken. */
  .tooltip[data-placement="left"],
  .tooltip[data-placement="right"] {
    transition: top 90ms ease-out;
  }

  .tooltip-time {
    margin-bottom: 6px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 11px;
  }

  .tooltip-row {
    display: grid;
    grid-template-columns: 8px minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
    margin-top: 3px;
  }

  /* Touch tooltips show colored dots and values only, so they stay narrow. */
  .tooltip[data-touch] {
    min-width: 0;
  }

  .tooltip[data-touch] .tooltip-row {
    grid-template-columns: 8px auto;
  }

  .tooltip-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tooltip-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .empty,
  .error {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    padding: 20px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    text-align: center;
    font-size: 13px;
    box-sizing: border-box;
  }

  .error {
    color: #ff6b6b;
  }

  .controls-bar {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 0 calc(40 / 720 * 100%) 8px;
    box-sizing: border-box;
  }

  .controls-bar:empty {
    display: none;
  }

  .tool-icon-button,
  .mode-button,
  .tool-action-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    background: transparent;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    cursor: pointer;
    box-sizing: border-box;
    font: inherit;
  }

  .mode-button[active] {
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    background: color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 18%, transparent);
    border-color: var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
  }

  .tool-icon-button ha-icon,
  .mode-button ha-icon,
  .tool-action-button ha-icon {
    --mdc-icon-size: 18px;
  }

  .tools-panel {
    display: block;
    margin: 0 calc(40 / 720 * 100%) 8px;
    padding: 7px 8px;
    position: sticky;
    top: 0;
    z-index: 4;
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    border-radius: var(--better-history-radius, 8px);
    background: color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 96%, var(--primary-text-color, #fff) 4%);
    box-sizing: border-box;
  }

  .tool-range {
    min-width: 0;
  }

  .tool-range-row,
  .tool-actions,
  .range-values {
    display: flex;
    align-items: center;
  }

  .tool-range-row {
    gap: 8px;
  }

  .tool-range-control {
    flex: 1 1 auto;
    min-width: 120px;
  }

  .tool-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    font-size: 11px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tool-label ha-icon {
    --mdc-icon-size: 16px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
  }

  .tool-icon-button {
    width: 24px;
    height: 24px;
    border-radius: var(--better-history-radius, 8px);
  }

  .range-values {
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 0;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 10px;
  }

  .range-slider-stack {
    position: relative;
    height: 34px;
    display: flex;
    align-items: center;
    padding: 0 2px;
    cursor: ew-resize;
    touch-action: none;
  }

  .range-slider-stack::before {
    content: "";
    position: absolute;
    left: 2px;
    right: 2px;
    top: 50%;
    height: 3px;
    border-radius: 999px;
    background:
      linear-gradient(
        90deg,
        transparent,
        color-mix(in srgb, var(--better-history-border-color, var(--divider-color, #444)) 72%, transparent) 12%,
        color-mix(in srgb, var(--better-history-border-color, var(--divider-color, #444)) 72%, transparent) 88%,
        transparent
      );
    transform: translateY(-50%);
    box-shadow: inset 0 1px 1px rgb(0 0 0 / 14%);
  }

  .range-selection {
    position: absolute;
    top: 50%;
    height: 12px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 16%, transparent);
    transform: translateY(-50%);
    pointer-events: none;
    box-shadow: 0 0 8px color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 26%, transparent);
    z-index: 1;
  }

  .range-selection,
  .range-selection-hit {
    min-width: 0;
  }

  .range-selection::before,
  .range-selection-hit::before {
    content: "";
    position: absolute;
    left: 6px;
    right: 6px;
    top: 50%;
    height: 2px;
    border-radius: inherit;
    background: color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 82%, var(--primary-text-color, #fff) 18%);
    transform: translateY(-50%);
  }

  .range-selection-hit {
    position: absolute;
    left: 2px;
    right: 2px;
    top: 0;
    bottom: 0;
    min-width: 18px;
    border-radius: 999px;
    background: transparent;
    cursor: grab;
    pointer-events: none;
    touch-action: none;
    z-index: 1;
  }

  .range-selection-hit::before {
    display: none;
  }

  .range-selection-hit[dragging] {
    cursor: grabbing;
  }

  .range-slider {
    position: absolute;
    inset: 0;
    width: 100%;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: ew-resize;
    pointer-events: none;
    z-index: 2;
  }

  .range-slider::-webkit-slider-runnable-track {
    height: 34px;
    background: transparent;
  }

  .range-slider::-moz-range-track {
    height: 34px;
    background: transparent;
  }

  .range-slider::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 18px;
    margin-top: 3px;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 86%, var(--primary-text-color, #fff) 14%);
    box-shadow:
      0 0 0 2px color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 88%, transparent),
      0 1px 4px rgb(0 0 0 / 18%);
    pointer-events: none;
  }

  .range-slider::-moz-range-thumb {
    width: 12px;
    height: 18px;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4))) 86%, var(--primary-text-color, #fff) 14%);
    box-shadow:
      0 0 0 2px color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 88%, transparent),
      0 1px 4px rgb(0 0 0 / 18%);
    pointer-events: none;
  }

  .range-slider:focus-visible::-webkit-slider-thumb {
    outline: 1px solid var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    outline-offset: 3px;
  }

  .range-slider:focus-visible::-moz-range-thumb {
    outline: 1px solid var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    outline-offset: 3px;
  }

  .tool-actions {
    justify-content: flex-end;
    gap: 6px;
    min-width: 0;
  }

  .mode-switch {
    display: inline-flex;
    overflow: hidden;
    border-radius: var(--better-history-radius, 8px);
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
  }

  .mode-button {
    width: 30px;
    height: 30px;
    border: 0;
    border-right: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    transition: background-color 120ms ease;
  }

  .mode-button:last-child {
    border-right: 0;
  }

  .tool-action-button {
    width: 32px;
    height: 32px;
    padding: 0;
    border-radius: var(--better-history-radius, 8px);
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    font-size: 12px;
    transition: background-color 120ms ease;
  }

  .mode-button:hover,
  .tool-action-button:not(:disabled):hover {
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent);
  }

  .tool-reset-button {
    flex: 0 0 auto;
  }

  .tool-action-button:disabled {
    cursor: not-allowed;
    opacity: 0.42;
    color: var(--better-history-muted-color, var(--disabled-text-color, var(--secondary-text-color, #888)));
    background: color-mix(in srgb, var(--better-history-muted-color, var(--secondary-text-color, #888)) 12%, transparent);
    border-color: color-mix(in srgb, var(--better-history-muted-color, var(--divider-color, #444)) 55%, transparent);
  }

  @container (max-width: 360px) {
    .tool-range-row {
      flex-wrap: wrap;
    }

    .tool-range-control {
      flex: 1 1 0;
      min-width: 0;
    }

    .tool-actions {
      flex: 1 1 100%;
    }

    .tool-actions {
      justify-content: flex-end;
    }
  }

  @container (max-width: 560px) {
    .surface-header {
      margin-left: 0;
      margin-right: 0;
    }

    .date-picker-wrapper,
    .entity-picker {
      flex-basis: 100%;
      width: 100%;
    }

    .entity-add-trigger {
      width: fit-content;
      max-width: 100%;
    }
  }

  @media (max-width: 700px) {
    .surface-header {
      margin-left: 0;
      margin-right: 0;
    }
  }

  @media (hover: none) and (pointer: coarse) {
    .controls-bar {
      flex-direction: column;
      align-items: stretch;
    }

    .tools-panel {
      grid-template-columns: 1fr;
      padding: 8px;
    }

    .tool-actions {
      flex: 1 1 100%;
      justify-content: flex-end;
    }

    .tool-range-row {
      flex-wrap: wrap;
    }

    .tool-range-control {
      flex: 1 1 0;
      min-width: 0;
    }

    .range-slider-stack,
    .range-slider::-webkit-slider-runnable-track,
    .range-slider::-moz-range-track {
      height: 44px;
    }

    .range-selection {
      height: 18px;
    }

    .range-selection-hit {
      min-width: 44px;
    }

    .range-slider::-webkit-slider-thumb {
      width: 14px;
      height: 22px;
      margin-top: 4px;
    }

    .range-slider::-moz-range-thumb {
      width: 14px;
      height: 22px;
    }

    .date-picker-wrapper {
      width: 100%;
      max-width: 100%;
    }

    .date-picker-wrapper ha-date-range-picker {
      width: 100%;
    }
  }

  .date-picker-wrapper {
    flex: 0 1 auto;
    width: fit-content;
    max-width: 100%;
    min-width: 0;
    overflow: visible;
  }

  .date-picker-wrapper ha-date-range-picker {
    display: block;
  }

  .entity-picker {
    position: relative;
    flex: 1 1 0;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    display: block;
  }

  @container (max-width: 560px) {
    .entity-picker {
      flex: 0 1 auto;
      width: 100%;
    }
  }

  @media (hover: none) and (pointer: coarse) {
    .entity-picker {
      flex: 0 1 auto;
      width: 100%;
    }
  }

  .entity-picker-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    width: 100%;
    max-width: 100%;
  }

  .entity-picker-row--native {
    display: block;
  }

  .entity-picker-row--native .target-chip-row {
    margin-top: 6px;
  }

  .source-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    width: 100%;
    max-width: 100%;
  }

  .entity-trigger {
    flex: 0 0 auto;
    max-width: 100%;
    width: fit-content;
  }

  .target-picker {
    display: block;
    width: 100%;
    max-width: 100%;
    --ha-generic-picker-max-width: 400px;
  }

  .target-picker-done {
    display: block;
    margin: 8px 0 0 auto;
    padding: 7px 16px;
    border: 0;
    border-radius: var(--ha-button-border-radius, 18px);
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
    font: inherit;
    cursor: pointer;
  }

  .target-picker-done:hover {
    background: var(--primary-color, #03a9f4);
    filter: brightness(0.94);
  }

  .entity-add-trigger {
    width: fit-content;
  }

  .entity-add-trigger ha-icon {
    --mdc-icon-size: 20px;
  }

  .history-loading-indicator {
    position: absolute;
    top: 16px;
    right: 8px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 8px;
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    border-radius: 999px;
    background: color-mix(in srgb, var(--better-history-bg, var(--card-background-color, #1e1e2e)) 88%, var(--primary-color, #03a9f4) 12%);
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    box-shadow: 0 2px 8px rgb(0 0 0 / 14%);
    font-size: 11px;
    line-height: 1;
    pointer-events: none;
    transform: translateY(-50%);
    z-index: 1;
  }

  .history-loading-spinner {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--better-history-muted-color, var(--secondary-text-color, #888)) 28%, transparent);
    border-top-color: var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    box-sizing: border-box;
    animation: better-history-spin 850ms linear infinite;
  }

  @keyframes better-history-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .entity-menu,
  .entity-select-menu {
    position: fixed;
    top: -9999px;
    left: -9999px;
    display: none;
    width: min(420px, calc(100vw - 48px));
    max-height: 420px;
    padding: 12px;
    overflow: hidden;
    border: var(--wa-panel-border-width, 1px) var(--wa-panel-border-style, solid) var(--wa-color-surface-border, var(--divider-color, rgba(0, 0, 0, 0.12)));
    border-radius: var(--wa-panel-border-radius, var(--ha-dialog-border-radius, var(--ha-border-radius-3xl, 24px)));
    background: var(--wa-color-surface-raised, var(--card-background-color, #fff));
    box-shadow: var(--wa-shadow-m, var(--ha-box-shadow-m, 0 4px 8px rgba(0, 0, 0, 0.08)));
    box-sizing: border-box;
    z-index: 100;
  }

  .entity-menu[open],
  .entity-select-menu[open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 8px;
  }

  .entity-select-menu[open] {
    grid-template-rows: auto minmax(0, auto);
    max-height: 360px;
  }

  .entity-select-results {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
    overflow-y: auto;
  }

  .entity-select-result {
    background: transparent;
    border: 0;
    border-radius: var(--better-history-radius, 8px);
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    cursor: pointer;
    display: flex;
    flex-direction: column;
    font: inherit;
    gap: 1px;
    min-width: 0;
    padding: 8px;
    text-align: left;
  }

  .entity-select-result:hover {
    background: rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08);
  }

  .entity-menu-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .entity-menu-title {
    font-size: var(--wa-font-size-m, var(--ha-font-size-m, 14px));
    font-weight: var(--wa-font-weight-body, var(--ha-font-weight-normal, 400));
    color: var(--wa-color-text-normal, var(--primary-text-color));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin-right: 8px;
  }

  .entity-menu-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 0;
    background: transparent;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    cursor: pointer;
    font-size: 14px;
    flex-shrink: 0;
  }

  .entity-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    min-width: 0;
  }

  .source-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 32px;
    padding: 0 8px 0 3px;
    border-radius: 20px;
    border: var(--wa-border-width-md, 1.5px) solid;
    background: var(--card-background-color, var(--better-history-bg, #1e1e2e));
    box-sizing: border-box;
    max-width: 100%;
    overflow: hidden;
    flex-shrink: 0;
    user-select: none;
    -webkit-user-select: none;
  }

  .source-chip[draggable="true"] {
    cursor: grab;
  }

  .source-chip[draggable="true"]:active {
    cursor: grabbing;
  }

  .source-chip[dragging] {
    opacity: 0.48;
    outline: 2px solid var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    outline-offset: 2px;
  }

  .source-chip.entity-source-chip {
    border-color: var(--better-history-accent-color, var(--primary-color, #03a9f4));
  }

  .source-chip.attr-source-chip {
    border-color: var(--ha-color-amber-80, #ffb74d);
  }

  .source-chip.group-target-chip {
    border-color: var(--secondary-text-color, #888);
  }

  .group-target-chip .source-chip-icon {
    background: color-mix(in srgb, var(--secondary-text-color, #888) 20%, transparent);
  }

  .source-chip-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .entity-source-chip .source-chip-icon {
    background: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 20%, transparent);
  }

  .attr-source-chip .source-chip-icon {
    background: color-mix(in srgb, var(--ha-color-amber-80, #ffb74d) 20%, transparent);
  }

  .source-chip-icon ha-icon {
    --mdc-icon-size: 16px;
  }

  .source-chip-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--wa-font-size-s, 13px);
    color: var(--primary-text-color, var(--better-history-text-color, #fff));
  }

  .source-chip-remove {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--secondary-text-color, #888);
    cursor: pointer;
    flex-shrink: 0;
    padding: 0;
    font-size: 12px;
    line-height: 1;
  }

  .source-chip-remove:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .source-chip-remove:hover {
    background: color-mix(in srgb, var(--secondary-text-color, #888) 15%, transparent);
    color: var(--primary-text-color, #fff);
  }

  .source-settings-popover {
    position: fixed;
    top: -9999px;
    left: -9999px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 260px;
    padding: 12px;
    border: var(--wa-panel-border-width, 1px) var(--wa-panel-border-style, solid) var(--wa-color-surface-border, var(--divider-color, rgba(0, 0, 0, 0.12)));
    border-radius: var(--better-history-radius, 8px);
    background: var(--wa-color-surface-raised, var(--card-background-color, #fff));
    box-shadow: var(--wa-shadow-m, var(--ha-box-shadow-m, 0 4px 8px rgba(0, 0, 0, 0.08)));
    box-sizing: border-box;
    z-index: 110;
  }

  .entity-actions-popover {
    position: fixed;
    top: -9999px;
    left: -9999px;
    min-width: max-content;
    padding: 4px;
    border: var(--wa-panel-border-width, 1px) var(--wa-panel-border-style, solid) var(--wa-color-surface-border, var(--divider-color, rgba(0, 0, 0, 0.12)));
    border-radius: var(--better-history-radius, 8px);
    background: var(--wa-color-surface-raised, var(--card-background-color, #fff));
    box-shadow: var(--wa-shadow-m, var(--ha-box-shadow-m, 0 4px 8px rgba(0, 0, 0, 0.08)));
    box-sizing: border-box;
    z-index: 110;
  }

  .entity-actions-item {
    display: block;
    width: 100%;
    min-height: 36px;
    padding: 0 12px;
    border: 0;
    border-radius: calc(var(--better-history-radius, 8px) - 2px);
    background: transparent;
    color: var(--wa-color-text-normal, var(--primary-text-color, #111));
    cursor: pointer;
    font: inherit;
    text-align: left;
    white-space: nowrap;
  }

  .entity-actions-item:hover,
  .entity-actions-item:focus-visible {
    background: color-mix(in srgb, var(--primary-text-color, #111) 10%, transparent);
    outline: none;
  }

  .source-settings-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    color: var(--wa-color-text-normal, var(--primary-text-color));
    font-size: var(--wa-font-size-s, 13px);
  }

  .source-settings-input {
    box-sizing: border-box;
    width: 100%;
    height: 34px;
    border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    border-radius: var(--better-history-radius, 8px);
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color, #111);
    font: inherit;
    padding: 0 10px;
  }

  .source-settings-input:focus {
    border-color: var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    outline: none;
  }

  .source-settings-close {
    align-self: flex-end;
    min-height: 32px;
    border: 0;
    border-radius: var(--better-history-radius, 8px);
    background: var(--better-history-info-color, var(--info-color, var(--primary-color, #03a9f4)));
    color: var(--text-primary-color, #fff);
    cursor: pointer;
    font: inherit;
    padding: 0 12px;
  }

  .entity-browser {
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .entity-browser-title {
    font-size: var(--wa-font-size-m, var(--ha-font-size-m, 14px));
    font-weight: var(--wa-font-weight-body, var(--ha-font-weight-normal, 400));
    color: var(--wa-color-text-normal, var(--primary-text-color));
    margin-bottom: 2px;
  }

  .entity-breadcrumb {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    margin-bottom: 6px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 12px;
  }

  .entity-crumb {
    border: 0;
    background: transparent;
    color: inherit;
    padding: 0;
    font: inherit;
    cursor: pointer;
  }

  .entity-breadcrumb-sep {
    opacity: 0.5;
  }

  .entity-browser-list {
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }

  .entity-browser-entries {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .entity-browser-entry {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 8px;
    border-radius: var(--better-history-radius, 8px);
    cursor: pointer;
    font-size: 13px;
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
  }

  .entity-browser-entry:hover {
    background: rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08);
  }

  .entity-browser-entry--disabled {
    cursor: default;
    opacity: 0.45;
  }

  .entity-browser-entry--disabled:hover {
    background: transparent;
  }

  .entity-browser-entry--present {
    cursor: default;
    color: var(--ha-color-amber-80, #ffb74d);
    background: color-mix(in srgb, var(--ha-color-amber-80, #ffb74d) 14%, transparent);
    box-shadow: inset 3px 0 0 var(--ha-color-amber-80, #ffb74d);
  }

  .entity-browser-entry--present:hover {
    background: color-mix(in srgb, var(--ha-color-amber-80, #ffb74d) 14%, transparent);
  }

  .entity-browser-entry--removable {
    cursor: pointer;
  }

  .entity-browser-entry--removable:hover {
    background: color-mix(in srgb, var(--ha-color-amber-80, #ffb74d) 22%, transparent);
  }

  .entity-browser-entry--present .entity-browser-entry-type,
  .entity-browser-entry--present .entity-browser-entry-arrow {
    color: inherit;
    opacity: 0.78;
  }

  .entity-browser-entry-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
  }

  .entity-browser-entry-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .entity-browser-entry-secondary {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 11px;
    line-height: 1.25;
  }

  .entity-browser-entry-type,
  .entity-browser-entry-arrow {
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 11px;
    flex-shrink: 0;
  }

  .entity-browser-search {
    width: 100%;
    margin: 4px 0 6px;
  }

  .entity-browser-search-input {
    width: 100%;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    border-radius: var(--better-history-radius, 8px);
    background: color-mix(in srgb, var(--wa-color-surface-raised, var(--card-background-color, #fff)) 92%, var(--primary-text-color, #000) 8%);
    box-sizing: border-box;
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    font: inherit;
    font-size: 13px;
    outline: none;
  }

  .entity-browser-search-input::placeholder {
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
  }

  .entity-browser-search-input:focus {
    border-color: var(--better-history-accent-color, var(--primary-color, #03a9f4));
    box-shadow: 0 0 0 1px var(--better-history-accent-color, var(--primary-color, #03a9f4));
  }

  .entity-browser-search-results {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .entity-browser-search-empty,
  .entity-browser-search-count {
    padding: 8px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 12px;
  }

  .entity-browser-back {
    padding: 6px 8px;
    cursor: pointer;
    font-size: 12px;
    color: var(--better-history-accent-color, var(--primary-color, #03a9f4));
    border-radius: var(--ha-card-border-radius, 12px);
  }

  .entity-browser-back:hover {
    background: rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08);
  }

  .entity-browser-entity {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    border-radius: var(--better-history-radius, 8px);
    border: 1px solid var(--better-history-border-color, var(--divider-color, #444));
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    cursor: pointer;
    margin-bottom: 6px;
  }

  .entity-browser-entity:hover {
    background: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 10%, transparent);
  }

  .entity-browser-entity--disabled {
    cursor: default;
    opacity: 0.45;
    border-style: dashed;
  }

  .entity-browser-entity--disabled:hover {
    background: transparent;
  }

  .entity-browser-entity--present {
    cursor: default;
    color: var(--better-history-accent-color, var(--primary-color, #03a9f4));
    border-color: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 62%, var(--better-history-border-color, var(--divider-color, #444)));
    background: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 14%, transparent);
    box-shadow: inset 3px 0 0 var(--better-history-accent-color, var(--primary-color, #03a9f4));
  }

  .entity-browser-entity--present:hover {
    background: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 14%, transparent);
  }

  .entity-browser-entity--removable {
    cursor: pointer;
  }

  .entity-browser-entity--removable:hover {
    background: color-mix(in srgb, var(--better-history-accent-color, var(--primary-color, #03a9f4)) 22%, transparent);
  }

  .entity-browser-entity-id {
    font-size: 13px;
    font-weight: 500;
    color: var(--better-history-text-color, var(--primary-text-color, #fff));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .entity-browser-section-title {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    padding: 2px 8px 4px;
    margin-top: 2px;
  }

  .entity-browser-empty {
    padding: 12px;
    color: var(--better-history-muted-color, var(--secondary-text-color, #888));
    font-size: 13px;
    text-align: center;
  }
`, Or = [
  "ha-icon",
  "ha-button",
  "ha-icon-button",
  "ha-svg-icon",
  "ha-entity-picker",
  "ha-input-chip",
  "ha-assist-chip",
  "ha-generic-picker"
], Jt;
function os() {
  return Or.every((i) => customElements.get(i)) ? Promise.resolve() : (Jt ??= ls(Or, "Home Assistant UI components").catch((i) => {
    throw Jt = void 0, i;
  }), Jt);
}
var Qt;
function vl() {
  return customElements.get("ha-date-range-picker") ? Promise.resolve() : (Qt ??= ls(["ha-date-range-picker"], "ha-date-range-picker").catch((i) => {
    throw Qt = void 0, i;
  }), Qt);
}
var ei, Le = !1, Lr = !1;
function Mt() {
  return Le || customElements.get("ha-target-picker") ? (Le = !0, Promise.resolve(!0)) : (ei ??= bl().finally(() => {
    Le || (ei = void 0);
  }), ei);
}
async function bl() {
  try {
    await Cn(["ha-target-picker"]), Le = customElements.get("ha-target-picker") !== void 0, Le || zr();
  } catch (i) {
    zr(i);
  }
  return Le;
}
function zr(i) {
  Lr || (Lr = !0, i instanceof wt ? console.warn(`[ha-better-history] Failed to load ha-target-picker. Missing: ${i.result.missing.join(", ") || "unknown"}. Falling back to entity-only selection.`, i.cause ?? i) : console.warn("[ha-better-history] Failed to load ha-target-picker. Falling back to entity-only selection.", i));
}
async function ls(i, e) {
  try {
    await Cn(i);
    let t = i.filter((r) => !customElements.get(r));
    if (t.length > 0) throw Error(`Components were not registered: ${t.join(", ")}`);
  } catch (t) {
    throw t instanceof wt ? console.warn(`[ha-better-history] Failed to load ${e}. Missing: ${t.result.missing.join(", ") || "unknown"}.`, t.cause ?? t) : console.warn(`[ha-better-history] Failed to load ${e}.`, t), t;
  }
}
function wl() {
  return customElements.get("ha-date-range-picker") !== void 0;
}
async function xl() {
  try {
    await vl();
  } catch {
  }
}
function Sl(i) {
  return i.composedPath().some((e) => {
    let t = e.localName;
    return t === "ha-icon-button-prev" || t === "ha-icon-button-next";
  });
}
function $l(i) {
  let e = (t) => {
    Sl(t) || i.onOpen?.();
  };
  return g`
    <div
      class="date-picker-wrapper"
      @click=${e}
    >
      <ha-date-range-picker
        .hass=${i.hass}
        .startDate=${i.startDate}
        .endDate=${i.endDate}
        time-picker
        extended-presets
        @wa-show=${e}
        @picker-closed=${() => i.onClose?.()}
        @value-changed=${(t) => {
    let r = t.detail, n = r.value?.startDate ?? r.startDate, s = r.value?.endDate ?? r.endDate;
    n instanceof Date && s instanceof Date && i.onChange(n, s);
  }}
      ></ha-date-range-picker>
    </div>
  `;
}
function Tt(i = window.history.state) {
  return typeof i == "object" && !!i && ("dialog" in i || "dialogData" in i || "opensDialog" in i);
}
var lt = [
  "entity_id",
  "label_id",
  "floor_id",
  "area_id",
  "device_id"
], kl = [
  "label_id",
  "floor_id",
  "area_id",
  "device_id"
], Ae;
function cs(i) {
  let e = (Array.isArray(i) ? i : i === void 0 ? [] : [i]).filter((r) => typeof r == "string").map((r) => r.trim()).filter(Boolean), t = [...new Set(e)];
  return t.length > 0 ? t : void 0;
}
function R(i) {
  let e = {};
  for (let t of lt) {
    let r = cs(i?.[t]);
    r && (e[t] = r);
  }
  return e;
}
function Ml(i) {
  return lt.every((e) => cs(i?.[e]) === void 0);
}
function Tl(i, e) {
  let t = R(i), r = R(e), n = {};
  for (let s of lt) n[s] = [...t[s] ?? [], ...r[s] ?? []];
  return R(n);
}
function El(i, e, t) {
  let r = R(i);
  return R({
    ...r,
    [e]: (r[e] ?? []).filter((n) => n !== t)
  });
}
function Pl(i, e) {
  let t = R(i), r = R(e);
  return lt.every((n) => (t[n] ?? []).join(`
`) === (r[n] ?? []).join(`
`));
}
function B(i) {
  return R(i).entity_id ?? [];
}
function ds(i, e) {
  let t = R(i), r = R(e);
  return kl.some((n) => {
    let s = new Set(r[n] ?? []);
    return (t[n] ?? []).some((a) => !s.has(a));
  });
}
function Al(i, e) {
  let t = lt.map((u) => `${u}:${(e[u] ?? []).join(",")}`).join("|");
  if (Ae?.selectionKey === t && Ae.entities === i.entities && Ae.devices === i.devices && Ae.areas === i.areas) return Ae;
  let r = new Set(e.entity_id ?? []), n = new Set(e.label_id ?? []), s = new Set(e.floor_id ?? []), a = new Set(e.area_id ?? []), o = new Set(e.device_id ?? []), l = r.size, c = Object.values(i.areas ?? {}).filter((u) => u !== void 0), d = Object.values(i.devices ?? {}).filter((u) => u !== void 0), h = Object.values(i.entities ?? {}).filter((u) => u !== void 0);
  for (let u of n) {
    for (let m of c) (m.labels ?? []).includes(u) && a.add(m.area_id);
    for (let m of d) (m.labels ?? []).includes(u) && o.add(m.id);
    for (let m of h) (m.labels ?? []).includes(u) && r.add(m.entity_id);
  }
  for (let u of s) for (let m of c) m.floor_id === u && a.add(m.area_id);
  for (let u of a) {
    for (let m of d) m.area_id === u && o.add(m.id);
    for (let m of h) m.area_id === u && r.add(m.entity_id);
  }
  for (let u of o) for (let m of h) m.device_id === u && r.add(m.entity_id);
  let p = {
    selectionKey: t,
    entities: i.entities,
    devices: i.devices,
    areas: i.areas,
    candidates: [...r],
    explicitCount: l
  };
  return Ae = p, p;
}
function tt(i, e) {
  let { candidates: t, explicitCount: r } = Al(i, R(e));
  return t.filter((n, s) => s < r || i.states[n] !== void 0);
}
function us(i, e) {
  return tt(i, e).map((t) => i.states[t]).filter((t) => t !== void 0).map(Se).filter((t) => t !== void 0);
}
var Il = 8, Cl = 50, Dl = 20, Rl = [
  {
    name: "search_labels.entityName",
    weight: 10
  },
  {
    name: "search_labels.friendlyName",
    weight: 8
  },
  {
    name: "search_labels.deviceName",
    weight: 7
  },
  {
    name: "search_labels.areaName",
    weight: 6
  },
  {
    name: "search_labels.domainName",
    weight: 6
  },
  {
    name: "search_labels.entityId",
    weight: 3
  }
];
function Hr(i) {
  for (let e of i.composedPath()) {
    if (!e || typeof e != "object") continue;
    let t = e.dataset;
    if (t && t.targetType !== void 0) return t.targetType !== "entity" || typeof t.targetId != "string" || t.targetId.trim() === "" ? void 0 : {
      host: e,
      entityId: t.targetId
    };
  }
}
function Ue(i) {
  return typeof i == "object" && !!i && !Array.isArray(i);
}
function Gi(i) {
  return typeof i.attributes.friendly_name == "string" ? i.attributes.friendly_name : i.entity_id;
}
function Ol(i) {
  return typeof i == "string" && i.trim() !== "" ? i : void 0;
}
function ze(...i) {
  return i.find((e) => Ol(e) !== void 0);
}
function Ll(i) {
  return i.split(".")[0] ?? i;
}
function hs(i) {
  return i.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function zl(i, e) {
  let t = Gi(e), r = i.entities?.[e.entity_id], n = r?.device_id ? i.devices?.[r.device_id] : void 0, s = r?.area_id ?? n?.area_id, a = s ? i.areas?.[s] : void 0, o = ze(r?.name_by_user, r?.name, r?.original_name, t) ?? e.entity_id, l = ze(n?.name_by_user, n?.name), c = ze(a?.name), d = Ll(e.entity_id);
  return {
    id: e.entity_id,
    primary: t,
    secondary: e.entity_id,
    sorting_label: [t, e.entity_id].join("_"),
    search_labels: {
      entityName: o,
      friendlyName: t,
      deviceName: l ?? null,
      areaName: c ?? null,
      domainName: d,
      entityId: e.entity_id
    }
  };
}
function Et(i, e) {
  return i ? (e ?? Object.values(i.states).filter((t) => t !== void 0)).map((t) => zl(i, t)) : [];
}
function Hl(i, e) {
  if (i === e) return 0;
  if (Math.abs(i.length - e.length) > 2) return 3;
  let t = Array.from({ length: e.length + 1 }, (n, s) => s), r = Array(e.length + 1);
  for (let n = 1; n <= i.length; n += 1) {
    r[0] = n;
    for (let s = 1; s <= e.length; s += 1) {
      let a = i[n - 1] === e[s - 1] ? 0 : 1;
      r[s] = Math.min(r[s - 1] + 1, t[s] + 1, t[s - 1] + a);
    }
    t.splice(0, t.length, ...r);
  }
  return t[e.length] ?? 3;
}
function Nl(i) {
  return [
    i.primary,
    i.secondary,
    i.id,
    ...Object.values(i.search_labels).filter((e) => typeof e == "string")
  ].filter((e) => typeof e == "string").map(hs);
}
function Fl(i, e) {
  let t;
  for (let r of e) {
    if (r === i) {
      t = Math.max(t ?? 0, 120);
      continue;
    }
    let n = r.split(/[\s_.-]+/).filter(Boolean);
    n.some((s) => s === i) ? t = Math.max(t ?? 0, 110) : n.some((s) => s.startsWith(i)) ? t = Math.max(t ?? 0, 95) : r.includes(i) ? t = Math.max(t ?? 0, 80) : i.length >= 4 && n.some((s) => Hl(i, s) <= 1) && (t = Math.max(t ?? 0, 65));
  }
  return t;
}
function ps(i, e, t = Dl) {
  let r = hs(e).split(/\s+/).filter(Boolean);
  return r.length === 0 ? [] : i.map((n) => {
    let s = Nl(n), a = 0;
    for (let o of r) {
      let l = Fl(o, s);
      if (l === void 0) return;
      a += l;
    }
    return {
      item: n,
      score: a
    };
  }).filter((n) => n !== void 0).sort((n, s) => s.score - n.score || n.item.primary.localeCompare(s.item.primary)).slice(0, t).map((n) => n.item);
}
var Nr = !1;
async function gs() {
  if (!Nr) {
    try {
      await os();
    } catch {
    }
    Nr = Wi();
  }
}
function Wi() {
  return customElements.get("ha-generic-picker") !== void 0;
}
function ms(i) {
  let e = i.selectedEntityId && i.hass ? i.hass.states[i.selectedEntityId] : void 0, t = oc(i);
  return g`
    <div class="entity-picker"
      @picker-opened=${i.onEntityPickerOpened}
      @picker-closed=${i.onEntityPickerClosed}
    >
      <div class="entity-menu" ?open=${i.menuOpen} @click=${(r) => r.stopPropagation()}>
        <div class="entity-menu-top">
          <span class="entity-menu-title">${e ? Gi(e) : ""}</span>
          <button class="entity-menu-close" @click=${i.onCloseMenu}>&#x2715;</button>
        </div>
        ${ic(i)}
      </div>
      <div
        class="entity-picker-row ${i.targetPickerReady ? "entity-picker-row--native" : ""}"
        @dragover=${(r) => i.onSourceDragOver(void 0, r)}
        @drop=${(r) => i.onSourceDrop(void 0, r)}
      >
        ${i.targetPickerReady ? g`
              ${Vl(i)}
              ${Kl(i, t)}
            ` : g`
              ${i.hideEmptyPickerState ? Yl(i) : Xl(i)}
              ${t.map((r) => _s(r, i))}
            `}
      </div>
      ${i.hideEmptyPickerState && !i.targetPickerReady ? Zl(i) : f}
      ${i.loading ? g`
            <div class="history-loading-indicator" role="status" aria-label=${M(i.hass, "loading")}>
              <span class="history-loading-spinner"></span>
              <span class="history-loading-text">${M(i.hass, "loading")}</span>
            </div>
          ` : f}
      ${Ql(i)}
      ${ec(i)}
    </div>
  `;
}
var gt = /* @__PURE__ */ new WeakMap(), Bl = Object.freeze({}), ql = [
  "entity_id",
  "device_id",
  "area_id",
  "floor_id",
  "label_id"
], jl = {
  entity_id: "entity",
  device_id: "device",
  area_id: "area",
  floor_id: "floor",
  label_id: "label"
};
function ti(i) {
  return i.replace(/_/g, " ");
}
function Ul(i, e, t) {
  switch (e) {
    case "entity_id": {
      let r = i?.states[t];
      return {
        key: e,
        id: t,
        label: r ? Gi(r) : t,
        secondary: r ? t : void 0,
        icon: r ? fs(r) : "mdi:shape-outline"
      };
    }
    case "device_id": {
      let r = i?.devices?.[t];
      return {
        key: e,
        id: t,
        label: ze(r?.name_by_user, r?.name) ?? t,
        icon: "mdi:devices"
      };
    }
    case "area_id": {
      let r = i?.areas?.[t];
      return {
        key: e,
        id: t,
        label: ze(r?.name) ?? ti(t),
        icon: "mdi:texture-box"
      };
    }
    case "floor_id": {
      let r = i?.floors?.[t];
      return {
        key: e,
        id: t,
        label: ze(r?.name) ?? ti(t),
        icon: "mdi:home-floor-1"
      };
    }
    case "label_id":
      return {
        key: e,
        id: t,
        label: ti(t),
        icon: "mdi:label-outline"
      };
  }
}
function Gl(i) {
  let e = R(i.targetSelection);
  return ql.flatMap((t) => (e[t] ?? []).map((r) => Ul(i.hass, t, r)));
}
function Wl(i, e) {
  let t = !!(e.disableTargetPickerWhileLoading && e.loading), r = i.key === "entity_id" ? "entity-source-chip" : "group-target-chip";
  return g`
    <div
      class="source-chip target-chip ${r}"
      data-target-type=${jl[i.key]}
      data-target-id=${i.id}
      title=${i.secondary ?? i.label}
    >
      <span class="source-chip-icon"><ha-icon .icon=${i.icon}></ha-icon></span>
      <span class="source-chip-label">${i.label}</span>
      <button
        class="source-chip-remove"
        ?disabled=${t}
        @click=${(n) => {
    n.preventDefault(), n.stopPropagation(), e.onTargetSelectionChanged?.(El(e.targetSelection, i.key, i.id));
  }}
      >&#x2715;</button>
    </div>
  `;
}
function Kl(i, e) {
  let t = Gl(i);
  if (t.length === 0 && e.length === 0) return f;
  let r = (s) => {
    let a = Hr(s);
    a && i.explicitTargetEntityIds?.includes(a.entityId) && i.onEntityActionsOpen?.(a.entityId, a.host, s) && (s.preventDefault(), s.stopPropagation());
  }, n = (s) => {
    let a = s.currentTarget && gt.get(s.currentTarget);
    a?.timer !== void 0 && clearTimeout(a.timer);
  };
  return g`
    <div
      class="source-chip-row target-chip-row"
      @contextmenu=${r}
      @pointerdown=${(s) => {
    if (n(s), s.button !== 0 || s.pointerType === "mouse") return;
    let a = Hr(s), o = s.currentTarget;
    if (!o || !a || !i.explicitTargetEntityIds?.includes(a.entityId)) return;
    let l = {
      x: s.clientX,
      y: s.clientY,
      suppressClick: !1,
      timer: void 0
    };
    l.timer = setTimeout(() => {
      l.timer = void 0, a.host.isConnected && (l.suppressClick = i.onEntityActionsOpen?.(a.entityId, a.host, s) === !0, setTimeout(() => {
        l.suppressClick = !1;
      }, 1e3));
    }, 560), gt.set(o, l);
  }}
      @pointermove=${(s) => {
    let a = s.currentTarget && gt.get(s.currentTarget);
    a && (Math.abs(s.clientX - a.x) > 8 || Math.abs(s.clientY - a.y) > 8) && n(s);
  }}
      @pointerup=${n}
      @pointercancel=${n}
      @pointerleave=${n}
      @click=${{
    capture: !0,
    handleEvent(s) {
      let a = s.currentTarget && gt.get(s.currentTarget);
      a?.suppressClick && (a.suppressClick = !1, s.preventDefault(), s.stopPropagation());
    }
  }}
    >
      ${t.map((s) => Wl(s, i))}
      ${e.map((s) => _s(s, i))}
    </div>
  `;
}
function Vl(i) {
  return g`
    <ha-target-picker
      class="target-picker"
      .hass=${i.hass}
      .value=${Bl}
      .disabled=${!!(i.disableTargetPickerWhileLoading && i.loading)}
      @value-changed=${(e) => {
    let t = e.detail?.value, r = Tl(i.targetSelection, t);
    Pl(r, i.targetSelection) || i.onTargetSelectionChanged?.(r);
  }}
    ></ha-target-picker>
  `;
}
function Xl(i) {
  return g`
    <ha-generic-picker
      class="entity-trigger"
      .hass=${i.hass}
      .addButtonLabel=${M(i.hass, "add_target")}
      .value=${""}
      .getItems=${i.getItems}
      .emptyLabel=${""}
      .searchLabel=${M(i.hass, "search_entity")}
      .searchKeys=${Rl}
      @value-changed=${(e) => {
    let t = e.detail.value;
    t && i.onEntitySelected(t);
  }}
    ></ha-generic-picker>
  `;
}
function Yl(i) {
  let e = M(i.hass, "add_target");
  return g`
    <ha-button
      class="entity-trigger entity-add-trigger"
      size="s"
      appearance="filled"
      @click=${i.onEntityPickerOpened}
    >
      <ha-icon icon="mdi:playlist-plus" slot="start"></ha-icon>
      ${e}
    </ha-button>
  `;
}
function Zl(i) {
  let e = M(i.hass, "search_entity"), t = i.entitySearch ?? "", r = t.trim() ? i.getAdditionalItems(t).filter(Jl) : [];
  return g`
    <div class="entity-select-menu" ?open=${i.entityPickerOpen} @click=${(n) => n.stopPropagation()}>
      <input
        class="entity-browser-search-input"
        type="search"
        .value=${t}
        placeholder=${e}
        aria-label=${e}
        @input=${(n) => i.onEntitySearchChanged?.(n.target.value)}
        @click=${(n) => n.stopPropagation()}
        @keydown=${(n) => n.stopPropagation()}
      />
      ${r.length > 0 ? g`
        <div class="entity-select-results">
          ${r.map((n) => g`
            <button
              class="entity-select-result"
              @click=${() => {
    i.onEntitySearchChanged?.(""), i.onEntitySelected(n.id);
  }}
            >
              <span class="entity-browser-entry-label">${n.primary}</span>
              ${n.secondary ? g`<span class="entity-browser-entry-secondary">${n.secondary}</span>` : f}
            </button>
          `)}
        </div>
      ` : f}
    </div>
  `;
}
function Jl(i) {
  return Ue(i) && typeof i.id == "string" && typeof i.primary == "string";
}
function fs(i) {
  let e = i.attributes.icon;
  return typeof e == "string" && e ? e : {
    climate: "mdi:thermostat",
    sensor: "mdi:eye",
    binary_sensor: "mdi:radiobox-marked",
    light: "mdi:lightbulb",
    switch: "mdi:toggle-switch",
    input_boolean: "mdi:toggle-switch",
    fan: "mdi:fan",
    cover: "mdi:window-shutter",
    lock: "mdi:lock",
    media_player: "mdi:cast",
    vacuum: "mdi:robot-vacuum",
    camera: "mdi:camera",
    weather: "mdi:weather-partly-cloudy",
    device_tracker: "mdi:map-marker",
    person: "mdi:account",
    sun: "mdi:white-balance-sunny",
    alarm_control_panel: "mdi:shield",
    automation: "mdi:robot",
    script: "mdi:script-text",
    scene: "mdi:palette",
    timer: "mdi:timer"
  }[i.entity_id.split(".")[0]] ?? "mdi:bookmark";
}
function _s(i, e) {
  let t = Vi(i.id, e), r = Ki(i.id, e), n = i.kind === "entity_state", s = e.hass?.states[i.entityId], a = n ? "entity-source-chip" : "attr-source-chip", o = e.draggingSourceId === i.id, l = (i.kind === "entity_attribute" || i.kind === "entity_state") && r && !t, c, d, h = () => {
    c !== void 0 && (clearTimeout(c), c = void 0), d = void 0;
  }, p = (u) => {
    l && (u.preventDefault(), u.stopPropagation(), e.onSourceSettingsOpen(i, u));
  };
  return g`
    <div
      class="source-chip ${a}"
      data-source-id=${i.id}
      draggable=${r && !t}
      ?dragging=${o}
      @contextmenu=${p}
      @pointerdown=${(u) => {
    l && u.button === 0 && (d = {
      x: u.clientX,
      y: u.clientY
    }, c = setTimeout(() => {
      c = void 0, p(u);
    }, 560));
  }}
      @pointermove=${(u) => {
    d && (Math.abs(u.clientX - d.x) > 8 || Math.abs(u.clientY - d.y) > 8) && h();
  }}
      @pointerup=${h}
      @pointercancel=${h}
      @pointerleave=${h}
      @dragstart=${(u) => {
    h(), r && !t && e.onSourceDragStart(i.id, u);
  }}
      @dragend=${() => {
    h(), e.onSourceDragEnd();
  }}
      @dragover=${(u) => {
    r && !t && e.onSourceDragOver(i.id, u);
  }}
      @drop=${(u) => e.onSourceDrop(i.id, u)}
    >
      <span class="source-chip-icon">
        ${n && s ? g`<ha-icon .icon=${fs(s)}></ha-icon>` : g`<ha-icon .icon=${tc(i.valueType)}></ha-icon>`}
      </span>
      <span class="source-chip-label">${i.label}</span>
      ${t ? f : g`<button
            class="source-chip-remove"
            @click=${(u) => {
    u.preventDefault(), e.onSourceRemoved(i.id);
  }}
          >&#x2715;</button>`}
    </div>
  `;
}
function Ql(i) {
  return i.sourceSettingsSourceId ? g`
    <div
      class="source-settings-popover"
      data-source-settings-popover
      @click=${(e) => e.stopPropagation()}
      @pointerdown=${(e) => e.stopPropagation()}
      @keydown=${(e) => {
    e.stopPropagation(), e.key === "Escape" && i.onSourceSettingsClose();
  }}
    >
      ${i.sourceSettingsNumeric ? ys(i, i.sourceSettingsDecimals, (e) => i.onSourceSettingsDecimalsChanged?.(e)) : f}
      <label class="source-settings-field">
        <span>${M(i.hass, "attribute_unit")}</span>
        <input
          class="source-settings-input"
          .value=${i.sourceSettingsUnit ?? ""}
          placeholder=${M(i.hass, "attribute_unit_placeholder")}
          @input=${(e) => i.onSourceSettingsUnitChanged(e.target.value)}
        />
      </label>
      <label class="source-settings-field">
        <span>${M(i.hass, "group")}</span>
        <input
          class="source-settings-input"
          .value=${i.sourceSettingsGroup ?? ""}
          placeholder=${M(i.hass, "group_placeholder")}
          @input=${(e) => i.onSourceSettingsGroupChanged(e.target.value)}
        />
      </label>
      <button class="source-settings-close" @click=${i.onSourceSettingsClose}>
        ${M(i.hass, "done")}
      </button>
    </div>
  ` : f;
}
function ys(i, e, t) {
  return g`
    <label class="source-settings-field">
      <span>${M(i.hass, "decimals")}</span>
      <input
        class="source-settings-input"
        type="number"
        min="0"
        max="20"
        step="1"
        .value=${e === void 0 ? "" : String(e)}
        placeholder=${M(i.hass, "attribute_unit_placeholder")}
        @change=${(r) => {
    let n = r.target;
    n.validity.valid && t(n.value);
  }}
      />
    </label>
  `;
}
function Fr(i, e, t, r, n) {
  return g`
    <label class="source-settings-field">
      <span>${M(i.hass, e)}</span>
      <input
        class="source-settings-input"
        .value=${t ?? ""}
        placeholder=${M(i.hass, r)}
        @change=${(s) => n(s.target.value)}
      />
    </label>
  `;
}
function ec(i) {
  let e = i.entityActionsEntityId;
  return e ? g`
    <div
      class="entity-actions-popover"
      data-entity-actions-popover
      role="menu"
      @click=${(t) => t.stopPropagation()}
      @pointerdown=${(t) => t.stopPropagation()}
      @keydown=${(t) => {
    t.stopPropagation(), t.key === "Escape" && i.onEntityActionsClose?.();
  }}
    >
      ${i.hass?.states[e] && Se(i.hass.states[e])?.valueType === "number" && i.onEntityDecimalsChanged ? g`
            ${ys(i, i.entityActionsDecimals, (t) => i.onEntityDecimalsChanged?.(e, t))}
            ${Fr(i, "attribute_unit", i.entityActionsUnit, "attribute_unit_placeholder", (t) => i.onEntityUnitChanged?.(e, t))}
            ${Fr(i, "group", i.entityActionsGroup, "group_placeholder", (t) => i.onEntityGroupChanged?.(e, t))}
          ` : f}
      <button
        class="entity-actions-item"
        role="menuitem"
        @click=${() => i.onEntityAttributesSelect?.(e)}
      >
        ${M(i.hass, "select_attributes")}
      </button>
      <button class="entity-actions-item" @click=${i.onEntityActionsClose}>${M(i.hass, "done")}</button>
    </div>
  ` : f;
}
function tc(i) {
  switch (i) {
    case "number":
      return "mdi:chart-line";
    case "string":
      return "mdi:text";
    case "boolean":
      return "mdi:toggle-switch";
    default:
      return "mdi:code-tags";
  }
}
function ic(i) {
  let e = i.selectedEntityId && i.hass ? i.hass.states[i.selectedEntityId] : void 0, t = i.path, r = e ? (() => {
    if (t.length === 0) return e.attributes;
    let n = e.attributes;
    for (let s of t) {
      if (!Ue(n)) return;
      n = n[s];
    }
    return n;
  })() : void 0;
  return g`
    <div class="entity-browser">
      ${rc(e, i)}
      <div class="entity-browser-list">
        ${e ? nc(e, t, Ue(r) ? r : {}, i) : g`<div class="entity-browser-empty">${M(i.hass, "no_entity_selected")}</div>`}
      </div>
    </div>
  `;
}
function rc(i, e) {
  return !i || e.path.length === 0 ? g`` : g`
    <div class="entity-breadcrumb">
      ${e.path.map((t, r) => g`
          ${r > 0 ? g`<span class="entity-breadcrumb-sep">/</span>` : f}
          <button class="entity-crumb" @click=${() => e.onBreadcrumbClick(e.path.slice(0, r + 1))}>${t}</button>
        `)}
    </div>
  `;
}
function nc(i, e, t, r) {
  let n = Object.entries(t).sort(([a], [o]) => a.localeCompare(o)), s = n.some(([a, o]) => Ue(o) ? !0 : ot(o) !== void 0 && !!je(i, [...e, a]));
  return g`
    <div class="entity-browser-entries">
      ${e.length > 0 ? g`
            <div class="entity-browser-back" @click=${() => r.onBreadcrumbClick(e.slice(0, -1))}>
              &#x2190; ${M(r.hass, "back")}
            </div>
          ` : g`
            ${dc(i, r)}
            ${s ? g`
                  <div class="entity-browser-section-title">${M(r.hass, "attributes")}</div>
                  ${sc(r)}
                ` : f}
          `}
      ${e.length === 0 && r.attributeSearch.trim() ? hc(i, r) : n.map(([a, o]) => uc(i, a, o, e, r))}
    </div>
  `;
}
function sc(i) {
  let e = M(i.hass, "search_attributes");
  return g`
    <div class="entity-browser-search">
      <input
        class="entity-browser-search-input"
        type="search"
        .value=${i.attributeSearch}
        placeholder=${e}
        aria-label=${e}
        @input=${(t) => i.onAttributeSearchChanged(t.target.value)}
        @click=${(t) => t.stopPropagation()}
        @keydown=${(t) => t.stopPropagation()}
      />
    </div>
  `;
}
function Ki(i, e) {
  return e.selectedSources.some((t) => t.id === i);
}
function vs(i, e) {
  return (e.resolved?.series ?? []).some((t) => t.id === i);
}
function Vi(i, e) {
  return (e.resolved?.series ?? []).some((t) => t.id === i && t.forced !== !1);
}
function ac(i) {
  return {
    id: i.id,
    kind: i.attribute ? "entity_attribute" : "entity_state",
    entityId: i.entity,
    label: i.label,
    path: i.attribute,
    valueType: i.valueType,
    unit: i.unit,
    scalePreference: i.scalePreference
  };
}
function oc(i) {
  let e = [...(i.resolved?.series ?? []).filter((r) => r.forced === !1).map(ac), ...i.selectedSources.filter((r) => r.kind === "entity_attribute")], t = /* @__PURE__ */ new Set();
  return e.filter((r) => !t.has(r.id) && (t.add(r.id), !0));
}
function lc(i, e) {
  if (e.targetEntityIds?.includes(i)) return !0;
  let t = e.selectedSources.some((n) => n.entityId === i), r = (e.resolved?.series ?? []).some((n) => n.entity === i);
  return t || r;
}
function cc(i, e) {
  if (!i.entity_id.startsWith("climate.")) return !1;
  let t = e.selectedSources.some((n) => n.entityId.startsWith("climate.") && n.entityId !== i.entity_id), r = (e.resolved?.series ?? []).some((n) => n.entity.startsWith("climate.") && n.entity !== i.entity_id);
  return t || r;
}
function dc(i, e) {
  let t = Se(i);
  return t ? cc(i, e) ? g`
      <div class="entity-browser-entity entity-browser-entity--disabled">
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : e.explicitTargetEntityIds?.includes(i.entity_id) ? g`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => e.onEntityStateRemoved?.(i.entity_id)}>
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : e.targetEntityIds?.includes(i.entity_id) ? g`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--forced">
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : Ki(t.id, e) ? g`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => e.onSourceRemoved(t.id)}>
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : vs(t.id, e) ? Vi(t.id, e) ? g`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--forced">
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : g`
        <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => e.onSourceRemoved(t.id)}>
          <span class="entity-browser-entry-label">${i.entity_id}</span>
        </div>
      ` : lc(i.entity_id, e) ? g`
      <div class="entity-browser-entity entity-browser-entity--disabled">
        <span class="entity-browser-entry-label">${i.entity_id}</span>
      </div>
    ` : g`
    <div class="entity-browser-entity" @click=${() => e.onEntityStateAdded ? e.onEntityStateAdded(i.entity_id) : e.onSourceAdded(t)}>
      <span class="entity-browser-entry-label">${i.entity_id}</span>
    </div>
  ` : f;
}
function uc(i, e, t, r, n) {
  if (Ue(t)) return g`
      <div class="entity-browser-entry" @click=${() => n.onBreadcrumbClick([...r, e])}>
        <span class="entity-browser-entry-label">${e}</span>
        <span class="entity-browser-entry-arrow">&#x203A;</span>
      </div>
    `;
  let s = ot(t), a = [...r, e];
  if (!s) return f;
  let o = je(i, a);
  return o ? bs({
    label: e,
    source: o,
    type: s,
    opts: n
  }) : f;
}
function bs(i) {
  let { label: e, source: t, type: r, opts: n, secondary: s } = i, a = g`
    <span class="entity-browser-entry-text">
      <span class="entity-browser-entry-label">${e}</span>
      ${s ? g`<span class="entity-browser-entry-secondary">${s}</span>` : f}
    </span>
    <span class="entity-browser-entry-type">${r}</span>
  `;
  return Ki(t.id, n) ? g`
      <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--removable" @click=${() => n.onSourceRemoved(t.id)}>
        ${a}
      </div>
    ` : vs(t.id, n) ? Vi(t.id, n) ? g`
      <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--forced">
        ${a}
      </div>
    ` : g`
        <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--removable" @click=${() => n.onSourceRemoved(t.id)}>
          ${a}
        </div>
      ` : g`
    <div class="entity-browser-entry" @click=${() => n.onSourceAdded(t)}>
      ${a}
    </div>
  `;
}
function hc(i, e) {
  let t = pc(i, i.attributes, e.attributeSearch), r = t.slice(0, Cl);
  return r.length === 0 ? g`<div class="entity-browser-search-empty">${M(e.hass, "no_matching_attributes")}</div>` : g`
    <div class="entity-browser-search-results">
      ${r.map((n) => bs({
    label: n.key,
    source: n.source,
    type: n.valueType,
    opts: e,
    secondary: n.dottedPath
  }))}
      ${t.length > r.length ? g`<div class="entity-browser-search-count">${M(e.hass, "attribute_results_limited")}</div>` : f}
    </div>
  `;
}
function pc(i, e, t) {
  let r = t.trim().toLocaleLowerCase();
  if (!r) return [];
  let n = [], s = (a, o, l) => {
    if (!(l > Il)) for (let [c, d] of Object.entries(a)) {
      let h = [...o, c];
      if (Ue(d)) {
        s(d, h, l + 1);
        continue;
      }
      let p = ot(d), u = p ? je(i, h) : void 0;
      p && u && gc(h, d).includes(r) && n.push({
        key: c,
        dottedPath: h.join("."),
        valueType: p,
        source: u
      });
    }
  };
  return s(e, [], 0), n.sort((a, o) => {
    let l = Br(a, r), c = Br(o, r);
    return l === c ? a.dottedPath.length === o.dottedPath.length ? a.dottedPath.localeCompare(o.dottedPath) : a.dottedPath.length - o.dottedPath.length : l - c;
  });
}
function gc(i, e) {
  let t = typeof e == "string" || typeof e == "number" || typeof e == "boolean" ? String(e) : "";
  return [
    ...i,
    i.join("."),
    t
  ].join(" ").toLocaleLowerCase();
}
function Br(i, e) {
  let t = i.key.toLocaleLowerCase(), r = i.dottedPath.toLocaleLowerCase();
  return t.startsWith(e) ? 0 : r.startsWith(e) ? 1 : t.includes(e) ? 2 : r.includes(e) ? 3 : 4;
}
function mc(i) {
  return Array.isArray(i) ? i.join(".") : i;
}
function qr(i) {
  let e = mc(i.attribute);
  return e ? `attr:${i.entity}:${e}` : `state:${i.entity}`;
}
function jr(i) {
  return {
    ...i,
    ...Array.isArray(i.attribute) ? { attribute: [...i.attribute] } : {}
  };
}
function ii(i) {
  let e = i.scalePreference === "primary" || i.scalePreference === "secondary" ? i.scalePreference : void 0, t = i.group ?? i.scaleGroup;
  return {
    entity: i.entityId,
    ...i.kind === "entity_attribute" && i.path?.length ? { attribute: i.path.join(".") } : {},
    forced: !0,
    label: i.label,
    ...i.unit === void 0 ? {} : { unit: i.unit },
    ...$e(i.decimals) === void 0 ? {} : { decimals: i.decimals },
    ...zt(i.multiplier) === void 0 ? {} : { multiplier: i.multiplier },
    ...t === void 0 ? {} : { group: t },
    ...e ? { scalePreference: e } : {}
  };
}
function fc(i) {
  let e = i.config?.series?.length ? i.config.series.map(jr) : (i.config?.defaultEntities?.length ? i.config.defaultEntities : i.entities ?? []).map((a) => ({
    entity: a,
    forced: !0
  })), t = new Set(i.removedConfigSourceIds), r = [
    ...e.filter((a) => !t.has(qr(a))),
    ...i.targetSources.map(ii),
    ...i.selectedSources.map(ii),
    ...i.pendingSources.map(ii)
  ], n = /* @__PURE__ */ new Set(), s = [];
  for (let a of r) {
    let o = qr(a);
    if (n.has(o)) continue;
    n.add(o);
    let l = jr(a), c = i.scalePreferences[o], d = c === "primary" || c === "secondary" ? c : l.scalePreference;
    d === "primary" || d === "secondary" ? l.scalePreference = d : delete l.scalePreference, s.push(l);
  }
  return s;
}
function Ur(i, e) {
  let t = i.start.getTime(), r = Math.min(i.end.getTime(), e);
  return Number.isFinite(t) && Number.isFinite(r) && r > t ? {
    start: new Date(t),
    end: new Date(r)
  } : void 0;
}
function _c(i) {
  let e = typeof i.hours == "number" && Number.isFinite(i.hours) && i.hours > 0 ? i.hours : 24;
  if (i.rollingRelativeRange && !i.viewRangeZoomed) return {
    mode: "relative",
    hours: e
  };
  let t = i.now ?? Date.now(), r = Ur(i.viewRange, t) ?? Ur(i.loadedRange, t) ?? {
    start: /* @__PURE__ */ new Date(t - 864e5),
    end: new Date(t)
  };
  return {
    mode: "absolute",
    startDate: r.start,
    endDate: r.end
  };
}
function ri(i) {
  return i === "stair" || i === "line" || i === "column" ? i : void 0;
}
function yc(i) {
  return {
    series: fc(i),
    range: _c(i),
    lineMode: ri(i.runtimeLineMode) ?? ri(i.config?.lineMode) ?? ri(i.lineMode) ?? "stair",
    importedData: i.importedData
  };
}
function v(i, e, t, r) {
  var n = arguments.length, s = n < 3 ? e : r, a;
  if (typeof Reflect == "object" && typeof Reflect.decorate == "function") s = Reflect.decorate(i, e, t, r);
  else for (var o = i.length - 1; o >= 0; o--) (a = i[o]) && (s = (n < 3 ? a(s) : n > 3 ? a(e, t, s) : a(e, t)) || s);
  return n > 3 && s && Object.defineProperty(e, t, s), s;
}
var vc = 60, Gr = 1e3, bc = 24, wc = 28, xc = 720, me = 1e3, Sc = 18, $c = 44, kc = 12, Mc = 14, Tc = 25e-4, Ec = 0.012, Pc = 48, Ac = 0.5, Ic = 2, Cc = 6, Wr = 10, Dc = 24, Rc = 5, Oc = 0.1, Lc = 10, zc = 1.15, Hc = 48, Nc = 0.34, Fc = 0.72, Bc = 720, Xe = 2, qc = 46, Kr = 22, jc = [
  "current_temperature",
  "temperature",
  "hvac_action"
], Ye = /* @__PURE__ */ new Set(["current_temperature", "temperature"]), ws = 5, Vr = "haBetterHistory", Uc = 50;
function Gc(i) {
  let e = 0;
  for (let t of i) e += t >= "0" && t <= "9" ? 6.2 : t === "." || t === "," ? 3.2 : t === "-" ? 4 : 6.2;
  return Math.ceil(e);
}
function Xr(i, e = 0) {
  let t = Math.max(0, ...i.map((s) => Gc(s.value))), r = e > 0 ? e * 10 : 0, n = Math.max(t, r);
  return n > 0 ? n + ws : 0;
}
function ni(i) {
  return Bi(i);
}
function Yr(i) {
  let e = i?.trim();
  if (!e || !/^\d+$/.test(e)) return;
  let t = Number(e);
  return Number.isSafeInteger(t) && t > 0 ? t : void 0;
}
function Ie(i) {
  return i.group ?? i.scaleGroup;
}
function Wc(i) {
  return i.id.startsWith("attr:climate.") && (i.id.endsWith(":current_temperature") || i.id.endsWith(":temperature"));
}
function Kc(i) {
  return i.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && Y(e.unit))?.unit ?? i.find((e) => e.unit && Y(e.unit))?.unit;
}
function Vc(i) {
  let e = Kc(i);
  return e ? i.map((t) => {
    let r = be(t.unit, e) || t.unit === void 0 && Wc(t) ? e : t.unit;
    return r === t.unit ? t : {
      ...t,
      unit: r
    };
  }) : i;
}
var Ne, w = (Ne = class extends we {
  constructor(...e) {
    super(...e), this._targetSettings = {}, this.hours = 24, this.showDatePicker = !1, this.showEntityPicker = !1, this.showImportButton = !1, this.showExportButton = !0, this.showTimeRangeSelector = !0, this.showLineModeButtons = !0, this.showLegend = !0, this.showTooltip = !0, this.showGrid = !0, this.showScale = !0, this.autoScaleSplit = !0, this.showControls = !0, this.debugPerformance = !1, this.toolsOpen = !1, this._hiddenSeriesIds = [], this._liveNow = Date.now(), this._datePickerReady = !1, this._entityComponentsReady = !1, this._targetPickerReady = !1, this._targetPickerLoadComplete = !1, this._attributeMenuOpen = !1, this._attributeSearch = "", this._path = [], this._selectedSources = [], this._selectedTargets = {}, this._removedConfigSourceIds = [], this._scalePreferences = {}, this._customEntityIds = [], this._entityPickerOpen = !1, this._datePickerOpen = !1, this._pendingAddedSources = [], this._data = new Za(this), this._tooltip = new Yo(this), this._browserHistoryInstanceId = `hbh-${Math.random().toString(36).slice(2)}`, this._prevClipX = /* @__PURE__ */ new Map(), this._prevStartTime = 0, this._prevEndTime = 0, this._prevContainerWidth = 0, this._wasLoading = !1, this._suppressLineAnimation = !1, this._suppressLiveRangeAnimation = !1, this._dragDropCommitted = !1, this._lastPickerOverlayOpen = !1, this._lastPointerDownInside = !1, this._syncingBrowserHistory = !1, this._datePickerHistoryClosing = !1, this._selectingEntityForAttributeMenu = !1, this._importedSeriesMeta = /* @__PURE__ */ new Map(), this._importedSources = [], this._importedDataActive = !1, this._containerWidth = 0, this._chartSurfaceHeight = 0, this._chartSurfaceConstrained = !1, this._surfaceHeaderContentHeight = 0, this._lastContentHeight = 0, this._graphTouchPointers = /* @__PURE__ */ new Map(), this._handleBrowserPopState = (t) => {
      let r = this._browserHistoryEntry(t.state);
      this._datePickerHistoryClosing = !1, this._syncingBrowserHistory = !0;
      try {
        if (!r) {
          this._closeBrowserHistoryOverlays();
          return;
        }
        this._openBrowserHistoryLayer(r.layer);
      } finally {
        this._syncingBrowserHistory = !1;
      }
    }, this._lastFetchKey = "", this._lastFetchSources = [], this._lastHassResolveTime = 0, this._getEntityPickerItems = () => Et(this.hass), this._getAdditionalEntityPickerItems = (t) => {
      if (!this.hass || !t?.trim()) return [];
      let r = new Set(this._pickerEntities().map((n) => n.entity_id));
      return ps(Et(this.hass, Object.values(this.hass.states).filter((n) => n !== void 0).filter((n) => !r.has(n.entity_id))), t);
    }, this._handleDocumentPointerDown = (t) => {
      this._lastPointerDownInside = this._isEventInsideAttributeOverlay(t), (this._attributeMenuOpen || this._sourceSettingsSourceId || this._entityActionsEntityId) && (this._lastPointerDownInside || (t.stopPropagation(), t.stopImmediatePropagation()));
    }, this._handleDocumentClick = (t) => {
      if (!this._attributeMenuOpen && !this._sourceSettingsSourceId && !this._entityActionsEntityId) {
        this._lastPointerDownInside = !1;
        return;
      }
      let r = this._lastPointerDownInside;
      this._lastPointerDownInside = !1, r || this._isEventInsideAttributeOverlay(t) || (this._entityActionsEntityId ? (t.preventDefault(), t.stopPropagation(), t.stopImmediatePropagation(), this._closeEntityActions()) : this._sourceSettingsSourceId ? (t.preventDefault(), t.stopPropagation(), t.stopImmediatePropagation(), this._sourceSettingsSourceId = void 0) : (t.preventDefault(), t.stopPropagation(), t.stopImmediatePropagation(), this._closeAttributeMenu()));
    };
  }
  getRuntimeConfigSnapshot() {
    return yc({
      config: this.config,
      entities: this.entities,
      targetSources: this._targetSources(),
      selectedSources: this._selectedSources,
      pendingSources: this._pendingAddedSources,
      removedConfigSourceIds: this._removedConfigSourceIds,
      scalePreferences: this._scalePreferences,
      rollingRelativeRange: this._usesRollingRelativeRange(),
      viewRangeZoomed: this._isViewRangeZoomed(),
      hours: this.config?.hours ?? this.hours ?? 24,
      viewRange: this._effectiveViewRange(),
      loadedRange: this._effectiveDateRange(),
      runtimeLineMode: this._runtimeLineMode,
      lineMode: this.lineMode,
      importedData: this._importedDataActive
    });
  }
  connectedCallback() {
    super.connectedCallback(), os().catch(() => {
    }), document.addEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.addEventListener("click", this._handleDocumentClick, !0), window.addEventListener("popstate", this._handleBrowserPopState), this._resizeObserver = new ResizeObserver((e) => {
      for (let t of e) if (t.target === this) {
        let r = Math.round(t.contentRect.width);
        r !== this._containerWidth && (this._containerWidth = r);
      } else t.target === this._observedChartSurface && this._syncChartSurfaceSize(t.contentRect.height);
    }), this._resizeObserver.observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), document.removeEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.removeEventListener("click", this._handleDocumentClick, !0), window.removeEventListener("popstate", this._handleBrowserPopState), this._datePickerHistoryClosing = !1, this._resizeObserver?.disconnect(), this._resizeObserver = void 0, this._surfaceHeaderObserver?.disconnect(), this._surfaceHeaderObserver = void 0, this._resetGraphGestureState(), this._sourceAddBatchTimer !== void 0 && (clearTimeout(this._sourceAddBatchTimer), this._sourceAddBatchTimer = void 0), this._pendingAttributeOpenTimer !== void 0 && (clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = void 0), this._closeEntityActions(), this._stopLiveClock();
  }
  _maxXTicks() {
    if (this._containerWidth <= 0) return 12;
    let e = Math.max(3, Math.floor(this._containerWidth * 640 / 36e3));
    return this._chartSurfaceHeight > 0 && this._chartSurfaceHeight < 120 ? Math.max(3, Math.min(e, Math.floor(this._chartSurfaceHeight / 24))) : e;
  }
  _observeChartSurface() {
    let e = this.renderRoot.querySelector(".chart-surface");
    e !== this._observedChartSurface && (this._observedChartSurface && this._resizeObserver?.unobserve(this._observedChartSurface), this._observedChartSurface = e ?? void 0, e ? (this._resizeObserver?.observe(e), this._syncChartSurfaceSize(e.getBoundingClientRect().height)) : this._chartSurfaceHeight !== 0 && (this._chartSurfaceHeight = 0, this._chartSurfaceConstrained = !1));
  }
  _syncChartSurfaceSize(e) {
    let t = Math.round(e), r = this._observedChartSurface?.querySelector(".chart-graphs"), n = r ? Math.round(r.offsetHeight) : 0;
    if (this._measureGraphLayout(r ?? void 0, n), this._lastContentHeight > 0 && n > 0 && n === this._lastContentHeight && Math.abs(t - this._chartSurfaceHeight) > Xe) return;
    this._lastContentHeight = n;
    let s = n < t - Xe || t < n - Xe, a = t < this._chartSurfaceHeight - Xe, o = this._graphGroupRenderCache?.graphHeight ?? 180, l = this._chartSurfaceConstrained && o !== 180;
    s || a || l ? (this._chartSurfaceHeight !== t && (this._chartSurfaceHeight = t), this._chartSurfaceConstrained ||= !0, this._syncSurfaceHeaderOffset(this._surfaceHeaderContentHeight)) : (this._chartSurfaceHeight !== 0 && (this._chartSurfaceHeight = 0), this._chartSurfaceConstrained &&= !1);
  }
  _observeSurfaceHeader() {
    let e = this.renderRoot.querySelector(".surface-header");
    e !== this._observedSurfaceHeader && (this._surfaceHeaderObserver && this._observedSurfaceHeader && this._surfaceHeaderObserver.unobserve(this._observedSurfaceHeader), this._observedSurfaceHeader && !e && (this._surfaceHeaderContentHeight = 0, this._syncSurfaceHeaderOffset(0)), this._observedSurfaceHeader = e ?? void 0, e && (this._surfaceHeaderObserver ||= new ResizeObserver((t) => {
      for (let r of t) this._surfaceHeaderContentHeight = r.contentRect.height, this._syncSurfaceHeaderOffset(r.contentRect.height);
    }), this._surfaceHeaderObserver.observe(e)));
  }
  _measureGraphLayout(e, t) {
    if (!e || t <= 0) return;
    let r = e.querySelectorAll(".graph-section").length, n = this._graphGroupRenderCache?.graphHeight;
    if (r <= 0 || n === void 0) return;
    let s = Math.max(0, t - r * n);
    this._measuredGraphLayout = {
      graphCount: r,
      graphHeight: n,
      overheadHeight: s
    };
  }
  _syncSurfaceHeaderOffset(e) {
    let t = this.renderRoot.querySelector(".chart-surface");
    if (!t) return;
    if (e <= 0) {
      t.style.getPropertyValue("--better-history-surface-header-offset") && t.style.removeProperty("--better-history-surface-header-offset");
      return;
    }
    let r = t.querySelector(".chart-graphs"), n = Math.round(t.getBoundingClientRect().height), s = r ? Math.round(r.offsetHeight) : 0, a = s > n - Xe, o = Math.max(0, (n - s) / 2), l = e + 10 - o, c = t.style.getPropertyValue("--better-history-surface-header-offset"), d = c !== "";
    if (this._chartSurfaceConstrained || a) {
      let p = Math.ceil(e + 10);
      if (c === `${p}px`) return;
      this._lastContentHeight = r ? Math.round(r.offsetHeight) : 0, t.style.setProperty("--better-history-surface-header-offset", `${p}px`);
      return;
    }
    if (l <= 0) {
      if (!d || l > -2) return;
      this._lastContentHeight = r ? Math.round(r.offsetHeight) : 0, t.style.removeProperty("--better-history-surface-header-offset");
      return;
    }
    let h = Math.ceil(2 * l);
    c !== `${h}px` && (this._lastContentHeight = r ? Math.round(r.offsetHeight) : 0, t.style.setProperty("--better-history-surface-header-offset", `${h}px`));
  }
  _effectiveStartDate() {
    return this._usesRollingRelativeRange() ? new Date(Date.now() - this._relativeRangeMs()) : this._rangeStart ?? this.startDate ?? this.config?.startDate ?? new Date(Date.now() - this._relativeRangeMs());
  }
  _effectiveEndDate() {
    if (this._usesRollingRelativeRange()) return /* @__PURE__ */ new Date();
    let e = this._requestedEndDate(), t = this._liveNow || Date.now();
    return e.getTime() > t ? new Date(t) : e;
  }
  _requestedEndDate() {
    return this._rangeEnd ?? this.endDate ?? this.config?.endDate ?? /* @__PURE__ */ new Date();
  }
  _rangeExtendsFuture() {
    return this._requestedEndDate().getTime() > Date.now();
  }
  _relativeRangeMs() {
    return (this.config?.hours ?? this.hours ?? 24) * 36e5;
  }
  _usesRollingRelativeRange() {
    return !this._importedDataActive && !this._rangeStart && !this._rangeEnd && !this.startDate && !this.endDate && !this.config?.startDate && !this.config?.endDate;
  }
  _effectiveDateRange() {
    if (this._usesRollingRelativeRange()) {
      let e = /* @__PURE__ */ new Date();
      return {
        start: new Date(e.getTime() - this._relativeRangeMs()),
        end: e
      };
    }
    return {
      start: this._effectiveStartDate(),
      end: this._effectiveEndDate()
    };
  }
  _syncLiveClock() {
    if (!this._rangeExtendsFuture()) {
      this._stopLiveClock();
      return;
    }
    if (this._liveNowTimer !== void 0) return;
    let e = Date.now();
    this._viewEnd &&= new Date(e), this._liveNow = e, this._liveNowTimer = setInterval(() => {
      if (!this._rangeExtendsFuture()) {
        this._stopLiveClock();
        return;
      }
      let t = this._effectiveEndDate().getTime(), r = !this._viewEnd || Math.abs(this._viewEnd.getTime() - t) <= Gr * 2, n = Date.now();
      this._liveNow = n, r && (this._viewEnd = new Date(n));
    }, Gr);
  }
  _stopLiveClock() {
    this._liveNowTimer !== void 0 && (clearInterval(this._liveNowTimer), this._liveNowTimer = void 0);
  }
  _browserHistoryEntry(e = window.history.state) {
    let t = typeof e == "object" && e ? e[Vr] : void 0;
    if (typeof t != "object" || !t) return;
    let r = t;
    if (r.instanceId === this._browserHistoryInstanceId && (r.layer === "date-picker" || r.layer === "target-picker" || r.layer === "attribute-picker")) return {
      instanceId: r.instanceId,
      layer: r.layer
    };
  }
  _browserHistoryState(e) {
    return {
      ...typeof window.history.state == "object" && window.history.state !== null ? window.history.state : {},
      [Vr]: {
        instanceId: this._browserHistoryInstanceId,
        layer: e
      }
    };
  }
  _pushBrowserHistoryLayer(e) {
    this._syncingBrowserHistory || this._browserHistoryEntry()?.layer !== e && (Tt() || window.history.pushState(this._browserHistoryState(e), "", window.location.href));
  }
  _replaceBrowserHistoryLayer(e) {
    this._syncingBrowserHistory || Tt() || window.history.replaceState(this._browserHistoryState(e), "", window.location.href);
  }
  _closeBrowserHistoryLayer(e, t) {
    !this._syncingBrowserHistory && this._browserHistoryEntry()?.layer === e ? window.history.back() : t();
  }
  _openBrowserHistoryLayer(e) {
    this._datePickerOpen = e === "date-picker", this._entityPickerOpen = e === "target-picker", this._attributeMenuOpen = e === "attribute-picker", e === "date-picker" && this.renderRoot.querySelector("ha-date-range-picker")?.open?.(), e !== "attribute-picker" && (this._attributeSearch = "");
  }
  _closeBrowserHistoryOverlays() {
    this._datePickerOpen && this._closeDatePickerOverlay(), (this._attributeMenuOpen || this._entityPickerOpen) && this._closePickerOverlay();
  }
  _closePickerOverlay() {
    this._attributeMenuOpen = !1, this._entityPickerOpen = !1, this._attributeSearch = "", this._sourceSettingsSourceId = void 0, this._closeEntityActions();
  }
  _closeDatePickerOverlay() {
    this._datePickerOpen && (this._datePickerOpen = !1, this.renderRoot.querySelector("ha-date-range-picker")?.shadowRoot?.querySelector("date-range-picker")?.dispatchEvent(new Event("cancel-date-picker", {
      bubbles: !0,
      composed: !0
    })));
  }
  _effectiveLineMode() {
    return this._runtimeLineMode ?? this.config?.lineMode ?? this.lineMode;
  }
  _effectiveViewRange() {
    let e = this._resolved?.startDate ?? this._effectiveStartDate(), t = this._rangeExtendsFuture() ? this._effectiveEndDate() : this._resolved?.endDate ?? this._effectiveEndDate(), r = this._viewStart && this._viewStart.getTime() >= e.getTime() ? this._viewStart : e, n = this._viewEnd && this._viewEnd.getTime() <= t.getTime() ? this._viewEnd : t;
    if (n.getTime() <= r.getTime()) return {
      start: e,
      end: t
    };
    let s = this._minViewSpanMs();
    if (n.getTime() - r.getTime() >= s) return {
      start: r,
      end: n
    };
    let a = e.getTime(), o = t.getTime(), l = Math.min(Math.max(r.getTime(), a), o - s);
    return {
      start: new Date(l),
      end: new Date(l + s)
    };
  }
  _pickerEntities() {
    return this.hass ? [...this.config?.defaultEntities ?? [], ...this._customEntityIds].filter((e) => typeof e == "string" && e !== "").filter((e, t, r) => r.indexOf(e) === t).map((e) => this.hass?.states[e]).filter((e) => e !== void 0) : [];
  }
  _fetchSources() {
    let e = [], t = /* @__PURE__ */ new Set();
    if (this._resolved && !this._importedDataActive) for (let n of this._activeResolvedSeries()) t.has(n.id) || (t.add(n.id), e.push(Qo(n)));
    let r = this._importedDataActive ? this._importedSources : [...this._targetSources(), ...this._selectedSources];
    for (let n of r) for (let s of this._expandedSelectedSources(n)) t.has(s.id) || (t.add(s.id), e.push(s));
    return e;
  }
  _selectedSourcesForDisplay() {
    let e = /* @__PURE__ */ new Set(), t = [], r = this._importedDataActive ? this._importedSources : [
      ...this._targetSources(),
      ...this._selectedSources,
      ...this._pendingAddedSources
    ];
    for (let n of r) e.has(n.id) || (e.add(n.id), t.push(n));
    return t;
  }
  _targetEntityIds() {
    return this.hass ? tt(this.hass, this._selectedTargets) : [];
  }
  _targetSources() {
    return this.hass ? us(this.hass, this._selectedTargets).map((e) => {
      let t = this._targetSettings[e.entityId];
      return {
        ...e,
        decimals: t?.decimals,
        unit: t?.unit ?? e.unit,
        group: t?.group
      };
    }) : [];
  }
  _isDefaultSource(e) {
    return this._activeResolvedSeries().some((t) => t.id === e.id && t.forced !== !1);
  }
  _activeResolvedSeries() {
    return this._resolved ? this._resolved.series.filter((e) => !this._removedConfigSourceIds.includes(e.id)) : [];
  }
  _activeResolvedConfig() {
    if (this._resolved) return {
      ...this._resolved,
      series: this._activeResolvedSeries()
    };
  }
  _reconcileRemovedConfigSourceIds(e) {
    if (this._removedConfigSourceIds.length === 0) return;
    let t = new Set(e.series.filter((n) => n.forced === !1).map((n) => n.id)), r = this._removedConfigSourceIds.filter((n) => t.has(n));
    r.length !== this._removedConfigSourceIds.length && (this._removedConfigSourceIds = r);
  }
  _resolvedTemperatureUnit() {
    return this._resolved?.series.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && Y(e.unit))?.unit;
  }
  _resolvedSourceValueTypePromotionPending() {
    if (!this.hass || this._importedDataActive) return !1;
    let e = new Set(this._activeResolvedSeries().map((t) => t.id));
    return this._lastFetchSources.some((t) => {
      if (!e.has(t.id) || t.valueType !== "string") return !1;
      let r = this.hass?.states[t.entityId];
      if (!r) return !1;
      let n = t.kind === "entity_attribute" ? je(r, t.path ?? []) : Se(r);
      return n !== void 0 && n.valueType !== "string";
    });
  }
  willUpdate(e) {
    this._data.debugPerformance = this.debugPerformance || this.config?.debugPerformance === !0;
    let t = this._usesRollingRelativeRange(), r = this._effectiveDateRange(), n = r.start.getTime(), s = r.end.getTime(), a = this._rangeExtendsFuture();
    this._syncLiveClock(), e.has("hass") && (a || t) && this._data.updateLivePoints(this.hass, this._lastFetchSources, new Date(n), new Date(s));
    let o = n !== this._prevStartTime || s !== this._prevEndTime, l = this._containerWidth !== this._prevContainerWidth, c = e.has("_rangeStart") || e.has("_rangeEnd") || e.has("startDate") || e.has("endDate") || e.has("config") || e.has("hours"), d = (a || t) && o && !l && !c;
    this._suppressLiveRangeAnimation = d, (o || l) && (d || this._prevClipX.clear(), this._prevStartTime = n, this._prevEndTime = s, this._prevContainerWidth = this._containerWidth), this._data.loading && this._data.series.length === 0 && this._prevClipX.clear();
    let h = /* @__PURE__ */ "_rangeStart._rangeEnd._selectedSources._selectedTargets._removedConfigSourceIds._scalePreferences.hass.config.entities.hours.startDate.endDate.showDatePicker.showEntityPicker.showLegend.showTooltip.showGrid.showScale.autoScaleSplit.width.height.lineMode.lineWidth.backgroundColor.graphTitle.titleFontFamily.titleFontSize.titleColor.language.debugPerformance.attributeUnits._runtimeLineMode".split(".");
    if (h.some((p) => e.has(p))) {
      let p = !h.some(($) => $ !== "hass" && e.has($));
      if ((e.has("config") || e.has("entities")) && (this._importedDataActive = !1, this._importedSeriesMeta.clear(), this._importedSources = []), p) {
        let $ = Math.floor(Date.now() / 1e3) * 1e3, A = this._resolvedSourceValueTypePromotionPending();
        if ((a || t) && this._lastFetchKey && (this._lastHassResolveTime = $, !t && !A) || !t && $ === this._lastHassResolveTime && this._lastFetchKey && !A) return;
        this._lastHassResolveTime = $;
      }
      let u = _l({
        config: this.config,
        entities: this.entities,
        hours: this.hours,
        startDate: r.start,
        endDate: r.end,
        showDatePicker: this.showDatePicker,
        showEntityPicker: this.showEntityPicker,
        showLegend: this.showLegend,
        showTooltip: this.showTooltip,
        showGrid: this.showGrid,
        showScale: this.showScale,
        autoScaleSplit: this.autoScaleSplit,
        width: this.width,
        height: this.height,
        lineMode: this._effectiveLineMode(),
        lineWidth: this.lineWidth,
        backgroundColor: this.backgroundColor,
        title: this.graphTitle,
        titleFontFamily: this.titleFontFamily,
        titleFontSize: this.titleFontSize,
        titleColor: this.titleColor,
        language: this.language,
        hass: this.hass,
        attributeUnits: this.attributeUnits
      });
      this._reconcileRemovedConfigSourceIds(u), this._resolved = u, this._rangeStart || this._rangeEnd || t || (this._rangeStart = u.startDate, this._rangeEnd = u.endDate), this._viewStart || this._viewEnd || t || (this._viewStart = u.startDate, this._viewEnd = u.endDate);
      let m = this._fetchSources(), _ = Oe(m), x = t ? `${_}|rolling|${this._relativeRangeMs()}` : `${_}|${u.startDate.getTime()}|${u.endDate.getTime()}`;
      if (x !== this._lastFetchKey) {
        let $ = _ === Oe(this._lastFetchSources) && this._lastFetchKey !== "";
        if (this._lastFetchSources.length > 0 && !$) {
          let A = new Set(this._lastFetchSources.map((N) => N.id)), K = new Set(m.map((N) => N.id)), U = m.filter((N) => !A.has(N.id)), ue = this._lastFetchSources.filter((N) => !K.has(N.id)).map((N) => N.id);
          U.length > 0 && ue.length === 0 ? (this._lastFetchKey = x, this._lastFetchSources = m, this._data.addSources(this.hass, U, u.startDate, u.endDate)) : ue.length > 0 && U.length === 0 ? (this._lastFetchKey = x, this._lastFetchSources = m, this._data.removeSources(ue)) : (this._lastFetchKey = x, this._lastFetchSources = m, this._data.fetch(this.hass, m, u.startDate, u.endDate));
        } else this._lastFetchKey = x, this._lastFetchSources = m, this._data.fetch(this.hass, m, u.startDate, u.endDate);
      }
      u.showDatePicker && !this._datePickerReady && xl().then(() => {
        this._datePickerReady = wl();
      }), u.showEntityPicker && !this._entityComponentsReady && gs().then(() => {
        this._entityComponentsReady = Wi();
      }), u.showEntityPicker && !this._targetPickerReady && Mt().then(($) => {
        this._targetPickerReady = $ && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
      });
    }
  }
  updated(e) {
    this._observeChartSurface(), this._observeSurfaceHeader(), e.has("_attributeMenuOpen") && this._attributeMenuOpen && this._positionEntityMenu(), e.has("_sourceSettingsSourceId") && this._sourceSettingsSourceId && this._positionSourceSettingsPopover(), e.has("_entityActionsEntityId") && this._entityActionsEntityId && (this._positionEntityActionsPopover(), this.renderRoot.querySelector(".entity-actions-item")?.focus()), (e.has("_attributeMenuOpen") || e.has("_entityPickerOpen") || e.has("_datePickerOpen") || e.has("_sourceSettingsSourceId") || e.has("_entityActionsEntityId")) && this._emitPickerOverlayState(), this._emitGraphVisibilityState(), this._animateClipPaths(), this._data.clearChangedSourceIds(), this._wasLoading = this._data.loading, this._suppressLiveRangeAnimation = !1;
  }
  _emitPickerOverlayState() {
    let e = this._datePickerOpen || this._attributeMenuOpen || this._entityPickerOpen || this._sourceSettingsSourceId !== void 0 || this._entityActionsEntityId !== void 0;
    e !== this._lastPickerOverlayOpen && (this._lastPickerOverlayOpen = e, this.dispatchEvent(new CustomEvent("picker-overlay-changed", {
      detail: { open: e },
      bubbles: !0,
      composed: !0
    })));
  }
  _onDateRangeChanged(e, t) {
    this._rangeStart = e, this._rangeEnd = t, this._viewStart = e, this._viewEnd = t, this.dispatchEvent(new CustomEvent("range-changed", {
      detail: {
        startDate: e,
        endDate: t
      },
      bubbles: !0,
      composed: !0
    })), this.requestUpdate();
  }
  _onDatePickerOpened() {
    this._datePickerOpen || this._datePickerHistoryClosing || (this._datePickerOpen = !0, this._pushBrowserHistoryLayer("date-picker"));
  }
  _onDatePickerClosed() {
    this._datePickerOpen && (this._datePickerOpen = !1, this._datePickerHistoryClosing = !this._syncingBrowserHistory && this._browserHistoryEntry()?.layer === "date-picker", this._datePickerHistoryClosing && window.history.back());
  }
  _pickScaleGroup(e, t, r) {
    if (e.valueType !== "number") return `series:${e.id}`;
    let n = Ie(e);
    if (n) {
      let a = Yr(n);
      if (a !== void 0) {
        let o = (r ?? this._scaleGraphKeys(t))[a - 1];
        if (o) return o;
      }
      return `group:${n}`;
    }
    let s = e.entityId.startsWith("climate.") && e.path?.length === 1 && Ye.has(e.path[0]);
    if (e.unit) {
      let a = t.find((d) => d.valueType === "number" && (d.unit === e.unit || be(d.unit, e.unit)));
      if (a) return a.scaleGroupKey;
      let o = this._resolved?.series.find((d) => d.valueType === "number" && (d.unit === e.unit || be(d.unit, e.unit)));
      if (o) return o.scaleGroupKey;
      let l = this._resolved?.series.find((d) => d.scaleGroupKey === "group:temperature");
      if (l && Y(e.unit)) return l.scaleGroupKey;
      let c = t.find((d) => d.scaleGroupKey === "group:temperature");
      if (c && Y(e.unit)) return c.scaleGroupKey;
    }
    if (s) {
      let a = t.find((o) => o.valueType === "number" && o.unit !== void 0 && Y(o.unit));
      return a ? a.scaleGroupKey : "group:temperature";
    }
    return e.unit ? `unit:${e.unit}` : `series:${e.id}`;
  }
  _scaleGraphKeys(e) {
    return [...new Set(e.filter((t) => t.valueType === "number" || t.valueType === "boolean").map((t) => t.valueType === "boolean" ? "group:boolean" : t.scaleGroupKey))];
  }
  _usesScaleGraphAlias(e) {
    return e.valueType === "number" && Yr(Ie(e)) !== void 0;
  }
  _renderSeriesFromSource(e, t, r, n, s = e.unit) {
    let a = e.entityId.startsWith("climate.") && e.path?.length === 1 ? e.path[0] : void 0, o = this._importedSeriesMeta.get(e.id);
    return {
      id: e.id,
      entity: e.entityId,
      label: e.label,
      color: o?.color ?? (a ? Fi[a] : void 0) ?? st(n),
      unit: s,
      decimals: e.decimals,
      scaleGroupKey: r,
      scaleMode: "auto",
      scalePreference: this._effectiveScalePreference(e.id, e.scalePreference ?? o?.scalePreference),
      lineMode: this._runtimeLineMode ?? o?.lineMode ?? this._defaultLineMode(),
      lineWidth: this._defaultLineWidth(),
      showPoints: o?.showPoints ?? !1,
      pointRadius: o?.pointRadius ?? 2.5,
      valueType: e.valueType,
      points: t?.points ?? []
    };
  }
  _unitForScaleGroup(e, t, r) {
    if (!e.unit || !Y(e.unit)) return e.unit;
    let n = r.find((s) => s.scaleGroupKey === t && be(s.unit, e.unit));
    return n?.unit ? n.unit : this._activeResolvedSeries().find((s) => s.scaleGroupKey === t && be(s.unit, e.unit))?.unit ?? e.unit;
  }
  _defaultLineMode() {
    let e = this._effectiveLineMode();
    return e === "line" || e === "column" ? e : "stair";
  }
  _defaultLineWidth() {
    let e = this.config?.lineWidth ?? this.lineWidth;
    return typeof e == "number" ? Number.isFinite(e) && e >= 0 ? String(e) : "2.5" : typeof e == "string" && e.trim() !== "" ? e.trim() : "2.5";
  }
  _effectiveScalePreference(e, t) {
    return this._scalePreferences[e] ?? t ?? "auto";
  }
  _showImportButton() {
    return this.showImportButton || this.config?.showImportButton === !0;
  }
  _showExportButton() {
    return this.config?.showExportButton !== !1 && this.showExportButton;
  }
  _showTimeRangeSelector() {
    return this.config?.showTimeRangeSelector !== !1 && this.showTimeRangeSelector;
  }
  _allSeriesHaveExplicitLineMode() {
    if (this._selectedSourcesForDisplay().length > 0) return !1;
    if (this.config?.lineMode != null) return !0;
    let e = this.config?.series;
    return e && e.length > 0 ? e.every((t) => t.lineMode != null) : !1;
  }
  _showLineModeButtons() {
    return !this._allSeriesHaveExplicitLineMode() && this.config?.showLineModeButtons !== !1 && this.showLineModeButtons;
  }
  _hasForcedConfigSeries() {
    return this._activeResolvedSeries().some((e) => e.forced !== !1);
  }
  _buildRenderSeries() {
    if (!this._resolved && !this._importedDataActive) return [];
    let e = this._importedDataActive ? [] : this._activeResolvedSeries().flatMap((o) => {
      let l = this._data.series.find((c) => c.source.id === o.id);
      return [{
        id: o.id,
        entity: o.entity,
        label: o.label,
        color: o.color,
        unit: o.unit,
        decimals: o.decimals,
        scaleGroupKey: o.scaleGroupKey,
        scaleMode: o.scaleMode,
        scaleMin: o.scaleMin,
        scaleMax: o.scaleMax,
        scalePreference: this._effectiveScalePreference(o.id, o.scalePreference),
        lineMode: this._runtimeLineMode ?? o.lineMode,
        lineWidth: o.lineWidth,
        showPoints: o.showPoints,
        pointRadius: o.pointRadius,
        valueType: o.valueType,
        points: l?.points ?? []
      }];
    }), t = [], r = new Set(e.map((o) => o.id));
    for (let o of this._selectedSourcesForDisplay()) for (let l of this._expandedSelectedSources(o)) {
      if (r.has(l.id)) continue;
      let c = this._data.series.find((d) => d.source.id === l.id);
      r.add(l.id), t.push({
        source: l,
        fetched: c
      });
    }
    let n = [...e], s = /* @__PURE__ */ new Map();
    for (let { source: o, fetched: l } of t) {
      if (this._usesScaleGraphAlias(o)) continue;
      let c = this._pickScaleGroup(o, n), d = this._unitForScaleGroup(o, c, n);
      s.set(o.id, {
        scaleGroupKey: c,
        unit: d
      }), n.push(this._renderSeriesFromSource(o, l, c, n.length, d));
    }
    let a = this._scaleGraphKeys(n);
    for (let { source: o, fetched: l } of t) {
      let c = s.get(o.id), d = c?.scaleGroupKey ?? this._pickScaleGroup(o, e, a);
      e.push(this._renderSeriesFromSource(o, l, d, e.length, c?.unit ?? this._unitForScaleGroup(o, d, n)));
    }
    return Vc(e);
  }
  _chartSourceKey() {
    return [...(this._importedDataActive ? [] : this._activeResolvedSeries()).map((e) => [
      e.id,
      e.label,
      e.color,
      e.unit ?? "",
      e.decimals ?? "",
      e.scaleGroupKey,
      e.scaleMode,
      e.scaleMin ?? "",
      e.scaleMax ?? "",
      this._effectiveScalePreference(e.id, e.scalePreference),
      e.lineMode,
      e.lineWidth,
      e.showPoints,
      e.pointRadius,
      e.valueType
    ].join("~")) ?? [], ...this._selectedSourcesForDisplay().flatMap((e) => this._expandedSelectedSources(e)).map((e) => [
      e.id,
      e.label,
      e.kind,
      e.unit ?? "",
      e.decimals ?? "",
      Ie(e) ?? "",
      this._effectiveScalePreference(e.id, e.scalePreference),
      e.valueType,
      this._defaultLineMode(),
      this._defaultLineWidth(),
      !1,
      kt
    ].join("~"))].join("|");
  }
  _chartData() {
    let e = this._hiddenSeriesIds.join("|"), t = this._chartSourceKey(), r = this._chartRenderCache, n = this._effectiveViewRange(), s = n.start.getTime(), a = n.end.getTime(), o = this._containerWidth, l = !this._data.loading, c = this._resolved?.autoScaleSplit ?? !0;
    if (r && r.seriesRef === this._data.series && r.sourceKey === t && r.hiddenKey === e && r.startTime === s && r.endTime === a && r.extendStairToEnd === l && r.autoScaleSplit === c && r.containerWidth === o) return r.data;
    let d = this._maxXTicks(), h = this._buildRenderSeries(), p = h.filter((A) => !this._hiddenSeriesIds.includes(A.id)), u = {
      start: s,
      end: Math.max(a, s + 1)
    }, m = this._data.debugPerformance, _ = m ? T() : 0, x = Do(h, p, u, this._resolved?.disableClimateOverlay ?? !1, d, l, c), $ = m ? T() - _ : 0;
    return m && W(m, "chart.build_data", {
      allSeriesCount: h.length,
      visibleSeriesCount: p.length,
      pointCount: p.reduce((A, K) => A + K.points.length, 0),
      groupCount: x.numericScales.length,
      segmentCount: x.segments.length,
      lineCount: x.numericLines.length,
      buildDurationMs: Math.round($)
    }), this._chartRenderCache = {
      seriesRef: this._data.series,
      sourceKey: t,
      hiddenKey: e,
      startTime: s,
      endTime: a,
      extendStairToEnd: l,
      autoScaleSplit: c,
      containerWidth: o,
      data: x
    }, x;
  }
  _graphGroups(e) {
    let t = this._maxXTicks(), r = this._graphHeightFor(e), n = this._graphGroupRenderCache;
    if (n && n.dataRef === e && n.maxXTicks === t && n.graphHeight === r) return n.groups;
    let s = Ho(e, t, r);
    return this._graphGroupRenderCache = {
      dataRef: e,
      maxXTicks: t,
      graphHeight: r,
      groups: s
    }, s;
  }
  _lineTargetX(e) {
    let t = e.points.split(" "), r = t[t.length - 1], n = r ? parseFloat(r.split(",")[0]) : 0;
    return Number.isFinite(n) ? n : 0;
  }
  _lineDomKey(e, t) {
    return `${t}:${e}`;
  }
  _safeLineDomId(e) {
    return e.replace(/[^a-zA-Z0-9]/g, "_");
  }
  _shouldAnimateLine(e, t, r = this._lineTargetX(e)) {
    let n = this._prevClipX.get(t) ?? 0;
    return this._data.loading && !this._suppressLineAnimation && !this._suppressLiveRangeAnimation && this._data.changedSourceIds.has(e.id) && r > n;
  }
  _graphHeightFor(e) {
    if (!this._chartSurfaceConstrained || this._chartSurfaceHeight <= 0) return 180;
    let t = this._graphCountFor(e), r = this._measuredGraphLayout?.graphCount === t ? this._measuredGraphLayout.overheadHeight : void 0, n = this._estimatedGraphOverhead(e, t), s = r ?? n, a = this._chartSurfaceHeight - s, o = this._containerWidth > 0 ? this._containerWidth * 640 / 720 : 640, l = Math.max(180, Math.min(Math.floor(o * Nc), Math.floor(this._chartSurfaceHeight / t * Fc), Bc)), c = Math.floor(Math.max(0, a) / t);
    return Math.max(Hc, Math.min(c, l));
  }
  _graphCountFor(e) {
    return Math.max(new Set(e.numericScales.map((t) => t.graphKey)).size, +!!e.allSeries.some((t) => t.valueType !== "number" && t.valueType !== "boolean"), 1);
  }
  _estimatedGraphOverhead(e, t) {
    let r = e.allSeries.filter((s) => s.valueType !== "number" && s.valueType !== "boolean").length, n = this._resolved?.showLegend ?? !0 ? t * 30 : 0;
    return t * 62 + n + (r > 0 ? 10 + r * 14 : 0);
  }
  _graphAxisGutters(e) {
    if (!(this._resolved?.showScale ?? !0)) return {
      left: "0px",
      right: "0px"
    };
    let t = 0, r = 0;
    for (let n of e) {
      let s = this._axisSeriesDots(n, "left"), a = this._axisSeriesDots(n, "right"), o = s.length || +!!this._draggingAxisSeriesId, l = a.length || +!!this._draggingAxisSeriesId;
      t = Math.max(t, Xr(n.yLabels, o)), r = Math.max(r, Xr(n.rightYLabels, l));
    }
    return {
      left: `${t}px`,
      right: `${r}px`
    };
  }
  _renderGraphGroup(e, t, r) {
    let n = this._resolved?.showLegend ?? !0, s = this._resolved?.showGrid ?? !0, a = this._resolved?.showScale ?? !0, o = e.series.map((u) => u.id).join("|"), l = a ? this._axisSeriesDots(e, "left") : [], c = a ? this._axisSeriesDots(e, "right") : [], d = 28 + e.graphHeight, h = d + 3, p = d + 16 + 6;
    return g`
      <div class="graph-section">
        <div class="graph-row" style=${`--axis-label-gap:${ws}px;--axis-left-gutter:${r.left};--axis-right-gutter:${r.right};`}>
          <div
            class="axis-labels axis-labels--left"
            style="height:${e.canvasHeight}px"
            @dragover=${(u) => this._onAxisDragOver("left", u)}
            @dragleave=${(u) => this._onAxisDragLeave("left", u)}
            @drop=${(u) => this._onAxisDrop(e, "left", u)}
          >
            ${a ? this._renderAxisColorDots(e, l, "left") : f}
            ${a ? e.yLabels.map((u) => g`<span class="y-axis-label y-axis-label--left" style="top:${u.y.toFixed(1)}px;">${u.value}</span>`) : f}
          </div>
          <div
            class="graph-canvas"
            data-series-ids=${o}
            style="height:${e.canvasHeight}px"
            @wheel=${(u) => this._onGraphWheel(u)}
            @pointerdown=${(u) => this._onGraphPointerDown(u)}
            @pointermove=${(u) => this._onGraphPointerMove(u)}
            @pointerup=${(u) => this._onGraphPointerEnd(u)}
            @pointercancel=${(u) => this._onGraphPointerEnd(u)}
          >
            <svg
              viewBox="${40} 0 ${640} ${e.svgHeight}"
              height="${e.svgHeight}"
              preserveAspectRatio="none"
            >
              ${s ? e.xLabels.map((u) => F`
                      <line class="grid-line grid-line--vertical" x1=${u.x.toFixed(1)} y1=${18} x2=${u.x.toFixed(1)} y2=${d}></line>
                    `) : f}
              ${s ? e.yLabels.map((u) => F`
                      <line class="grid-line grid-line--horizontal" x1=${40} y1=${u.y.toFixed(1)} x2=${680} y2=${u.y.toFixed(1)}></line>
                    `) : f}
              <defs>
                ${e.lines.map((u) => {
      let m = this._lineDomKey(u.id, t), _ = this._safeLineDomId(m), x = `clip-${_}`, $ = `rect-${_}`, A = this._lineTargetX(u), K = this._shouldAnimateLine(u, m, A) ? this._prevClipX.get(m) ?? 0 : A;
      return F`
                    <clipPath id=${x}>
                      <rect id=${$} x="0" y="0" width=${K} height=${e.svgHeight}></rect>
                    </clipPath>
                  `;
    })}
              </defs>
              ${e.heatingAreas.map((u) => F`<polygon class="climate-heating-area" points=${u.points}></polygon>`)}
              ${e.columns.map((u) => F`<rect class="column" x=${u.x.toFixed(1)} y=${u.y.toFixed(1)} width=${u.width.toFixed(1)} height=${u.height.toFixed(1)} fill=${u.fill}></rect>`)}
              ${e.lines.map((u) => {
      let m = this._lineDomKey(u.id, t), _ = `clip-${this._safeLineDomId(m)}`, x = this._lineTargetX(u), $ = this._shouldAnimateLine(u, m, x);
      return F`<polyline class="line" style=${`--better-history-line-width:${u.lineWidth};`} clip-path="url(#${_})" data-line-id=${u.id} data-line-dom-key=${m} data-animate-clip=${$ ? "true" : f} data-target-x=${x} points=${u.points} stroke=${u.color}></polyline>`;
    })}
              ${e.pointMarkers.map((u) => {
      let m = this._lineDomKey(u.id, t), _ = `clip-${this._safeLineDomId(m)}`;
      return F`
                  <path
                    class="point-markers"
                    style=${`--better-history-point-diameter:${u.radius * 2};`}
                    clip-path="url(#${_})"
                    d=${u.path}
                    stroke=${u.color}
                  ></path>
                `;
    })}
              ${e.segments.map((u) => F`<rect class="segment" x=${u.x} y=${u.y} width=${u.width} height="9" fill=${u.fill}></rect>`)}
              ${e.series.filter((u) => u.valueType !== "number" && u.valueType !== "boolean").map((u, m) => {
      let _ = p + m * 14;
      return F`<rect class="segment-border" x=${40} y=${_} width=${640} height="9" fill="none" stroke=${u.color}></rect>`;
    })}
              ${a ? F`<line class="axis" x1=${40} y1=${18} x2=${40} y2=${d}></line>` : f}
              ${a && e.rightYLabels.length > 0 ? F`<line class="axis" x1=${680} y1=${18} x2=${680} y2=${d}></line>` : f}
              ${a ? F`<line class="axis" x1=${40} y1=${d} x2=${680} y2=${d}></line>` : f}
              ${a && e.scale ? e.yLabels.map((u) => F`
                      <line class="axis tick" x1=${40} y1=${u.y.toFixed(1)} x2=${44} y2=${u.y.toFixed(1)}></line>
                    `) : f}
              ${a ? e.rightYLabels.map((u) => F`
                      <line class="axis tick" x1=${676} y1=${u.y.toFixed(1)} x2=${680} y2=${u.y.toFixed(1)}></line>
                    `) : f}
            </svg>
            ${a ? e.xLabels.map((u) => {
      let m = ((u.x - 40) / 640 * 100).toFixed(2);
      return g`<span class="x-axis-label ${u.bold ? "x-axis-label--bold" : ""}" style="left:${m}%;top:${h}px;">${u.label}</span>`;
    }) : f}
          </div>
          <div
            class="axis-labels axis-labels--right"
            style="height:${e.canvasHeight}px"
            @dragover=${(u) => this._onAxisDragOver("right", u)}
            @dragleave=${(u) => this._onAxisDragLeave("right", u)}
            @drop=${(u) => this._onAxisDrop(e, "right", u)}
          >
            ${a ? this._renderAxisColorDots(e, c, "right") : f}
            ${a ? e.rightYLabels.map((u) => g`<span class="y-axis-label y-axis-label--right" style="top:${u.y.toFixed(1)}px;">${u.value}</span>`) : f}
          </div>
        </div>
        ${n && e.allSeries.length > 0 ? g`
            <div class="graph-legend">
              ${e.allSeries.map((u) => {
      let m = this._hiddenSeriesIds.includes(u.id), _ = u.valueType === "string" ? `background:color-mix(in srgb,${u.color} 30%,transparent);border:1px solid ${u.color};` : `background:${u.color};`;
      return g`
                  <button class="legend-item" ?hidden-series=${m} @click=${() => this._toggleSeries(u.id)}>
                    <span class="swatch" style=${_}></span>
                    <span class="legend-label">${u.label}</span>
                  </button>
                `;
    })}
            </div>
          ` : f}
      </div>
    `;
  }
  _axisSeriesDots(e, t) {
    let r = new Set(e.scales.filter((n) => n.axis === t).flatMap((n) => [...n.ids]));
    return e.series.filter((n) => (n.valueType === "number" || n.valueType === "boolean") && r.has(n.id));
  }
  _renderAxisColorDots(e, t, r) {
    let n = this._draggingAxisSeriesId;
    if (t.length === 0 && !n) return f;
    let s = this._axisDropTarget === r && n ? this._canDropAxisSeries(e, n, r) ? "valid" : "invalid" : void 0, a = s === "valid" && n ? e.series.find((o) => o.id === n)?.color : void 0;
    return g`
      <span
        class="axis-color-dots axis-color-dots--${r}"
        style="top:${1}px;"
        data-drop-state=${s ?? f}
        @dragover=${(o) => this._onAxisDragOver(r, o)}
        @dragleave=${() => this._onAxisDragLeave(r)}
        @drop=${(o) => this._onAxisDrop(e, r, o)}
        @touchstart=${(o) => this._onAxisDotsTouchStart(e, r, o)}
      >
        ${a && r === "left" ? g`<span class="axis-drop-preview"><span class="axis-color-dot" style="background:${a};"></span></span>` : f}
        ${t.map((o) => {
      let l = this._canDragAxisSeries(e, o.id, r);
      return g`
            <span
              class="axis-color-dot-hit axis-color-dot-hit--${r}"
              style="color:${o.color};"
              data-series-id=${o.id}
              draggable=${l}
              ?dragging=${this._draggingAxisSeriesId === o.id}
              title=${o.label}
              @dragstart=${(c) => this._onAxisDotDragStart(e, o.id, r, c)}
              @dragend=${() => this._onAxisDotDragEnd()}
              @contextmenu=${(c) => c.preventDefault()}
            >
              <span class="axis-color-dot" style="background:${o.color};"></span>
            </span>
          `;
    })}
        ${a && r === "right" ? g`<span class="axis-drop-preview"><span class="axis-color-dot" style="background:${a};"></span></span>` : f}
      </span>
    `;
  }
  _axisDraggableSeries(e) {
    let t = e.series.filter((n) => n.valueType === "number" || n.valueType === "boolean"), r = new Set(t.map((n) => ni(n.unit)));
    return t.length >= 2 && r.size === 1 ? t : [];
  }
  _canDragAxisSeries(e, t, r) {
    return this._canDropAxisSeries(e, t, r === "left" ? "right" : "left");
  }
  _canDropAxisSeries(e, t, r) {
    let n = this._axisDraggableSeries(e).find((a) => a.id === t);
    if (!n) return !1;
    let s = e.scales.find((a) => a.axis === r);
    return s ? e.series.filter((a) => s.ids.has(a.id)).every((a) => ni(a.unit) === ni(n.unit)) : r === "right";
  }
  _onAxisDotDragStart(e, t, r, n) {
    this._canDragAxisSeries(e, t, r) ? (this._draggingAxisSeriesId = t, n.dataTransfer?.setData("text/plain", t), n.dataTransfer && (n.dataTransfer.effectAllowed = "move")) : n.preventDefault();
  }
  _clearAxisDrag() {
    this._draggingAxisSeriesId = void 0, this._axisDropTarget = void 0;
  }
  _onAxisDotDragEnd() {
    this._clearAxisDrag();
  }
  _onAxisDragOver(e, t) {
    (this._draggingAxisSeriesId ?? t.dataTransfer?.getData("text/plain")) && (this._axisDropTarget = e, t.preventDefault(), t.dataTransfer && (t.dataTransfer.dropEffect = "move"));
  }
  _onAxisDragLeave(e, t) {
    let r = t?.currentTarget, n = t?.relatedTarget;
    r instanceof Node && n instanceof Node && r.contains(n) || this._axisDropTarget === e && (this._axisDropTarget = void 0);
  }
  _onAxisDrop(e, t, r) {
    let n = this._draggingAxisSeriesId ?? r?.dataTransfer?.getData("text/plain");
    n && (r?.preventDefault(), this._axisDropTarget = void 0, this._canDropAxisSeries(e, n, t) && (this._scalePreferences = {
      ...this._scalePreferences,
      [n]: t === "right" ? "secondary" : "primary"
    }));
  }
  _onAxisDotsTouchStart(e, t, r) {
    let n = r.touches?.[0], s = r.currentTarget;
    if (!n || !s) return;
    let a = this._nearestAxisDot(s, n.clientX, n.clientY);
    a && this._onAxisDotTouchStart(e, a, t, r);
  }
  _nearestAxisDot(e, t, r) {
    let n;
    return e.querySelectorAll(".axis-color-dot-hit[data-series-id]").forEach((s) => {
      let a = s.dataset.seriesId;
      if (!a) return;
      let o = s.getBoundingClientRect(), l = o.left + o.width / 2, c = o.top + o.height / 2, d = Math.hypot(t - l, r - c);
      (!n || d < n.distance) && (n = {
        id: a,
        distance: d
      });
    }), n?.id;
  }
  _onAxisDotTouchStart(e, t, r, n) {
    if (!this._canDragAxisSeries(e, t, r)) return;
    n.preventDefault();
    let s = e.series.find((d) => d.id === t);
    if (!s) return;
    let a = n.currentTarget?.closest(".graph-row");
    this._draggingAxisSeriesId = t;
    let o = this.renderRoot?.querySelector(".axis-touch-drag-preview");
    if (o) {
      o.style.display = "block", o.style.background = s.color;
      let d = n.touches?.[0];
      d && this._positionAxisTouchPreview(o, d);
    }
    let l = (d) => {
      d.preventDefault();
      let h = d.touches[0];
      h && (this._axisDropTarget = a ? this._touchDropTarget(a, h.clientX, h.clientY) : void 0, o && this._positionAxisTouchPreview(o, h));
    }, c = () => {
      document.removeEventListener("touchmove", l), document.removeEventListener("touchend", c), document.removeEventListener("touchcancel", c), o && (o.style.display = "none", o.style.background = "");
      let d = this._axisDropTarget;
      d && this._onAxisDrop(e, d), this._clearAxisDrag();
    };
    document.addEventListener("touchmove", l, { passive: !1 }), document.addEventListener("touchend", c), document.addEventListener("touchcancel", c);
  }
  _positionAxisTouchPreview(e, t) {
    e.style.left = `${t.clientX}px`, e.style.top = `${t.clientY - qc}px`;
  }
  _touchDropTarget(e, t, r) {
    let n = e.querySelector(".axis-labels--left"), s = e.querySelector(".axis-labels--right");
    if (n && this._isTouchInsideAxisDropZone(n, t, r)) return "left";
    if (s && this._isTouchInsideAxisDropZone(s, t, r)) return "right";
  }
  _isTouchInsideAxisDropZone(e, t, r) {
    let n = e.getBoundingClientRect();
    return t >= n.left - Kr && t <= n.right + Kr && r >= n.top && r <= n.bottom;
  }
  _animateClipPaths() {
    let e = this.renderRoot;
    e && e.querySelectorAll("polyline[data-line-id]").forEach((t) => {
      let r = t.getAttribute("data-line-id"), n = t.getAttribute("data-line-dom-key") ?? r, s = Number(t.getAttribute("data-target-x"));
      if (!r || !n || !Number.isFinite(s)) return;
      let a = this._prevClipX.get(n) ?? 0, o = this._safeLineDomId(n), l = e.querySelector(`#rect-${o}`);
      if (l instanceof SVGRectElement) {
        if (t.getAttribute("data-animate-clip") !== "true") {
          l.style.removeProperty("transition"), l.setAttribute("width", s.toString()), this._prevClipX.set(n, s);
          return;
        }
        l.style.setProperty("transition", "none"), l.setAttribute("width", a.toString()), l.getBoundingClientRect(), l.style.setProperty("transition", "width 0.9s cubic-bezier(0.25, 0.1, 0.25, 1)"), l.setAttribute("width", s.toString()), this._prevClipX.set(n, s);
      }
      t.removeAttribute("data-animate-clip");
    });
  }
  _renderChartBody() {
    if (this._data.error) {
      this._queueGraphVisible(!1);
      let c = /timed?\s*out/i.test(this._data.error);
      return g`<div class="error">${M(this.hass, c ? "error_timeout" : "error")}</div>`;
    }
    if (!this._resolved || this._resolved.series.length === 0 && this._selectedSourcesForDisplay().length === 0) return this._queueGraphVisible(!1), f;
    let e = this._chartData(), t = e.visibleSeries.some((c) => c.points.length > 0), r = this._resolved.showTooltip, n = this._graphGroups(e), s = this._graphAxisGutters(n), a = n.length > 0 && (t || this._data.loading), o = this._isViewRangeZoomed();
    this._queueGraphVisible(a), this._suppressLineAnimation = this._wasLoading && !this._data.loading;
    let l = n.reduce((c, d) => c + d.canvasHeight, 0);
    if (t && r) {
      let c = n.flatMap((d) => d.allSeries.map((h) => ({
        id: h.id,
        label: h.label,
        color: h.color,
        decimals: Ar(this.hass, h.entity, h.id.startsWith("attr:"), h.decimals),
        unit: h.unit
      })));
      this._tooltip.sync(c, this._data.series, this._hiddenSeriesIds, l, e.timeBounds, No(this.hass, this.language));
    }
    return g`
      <div class="chart-surface">
        ${a ? g`
              <div class="chart-graphs"
                ?zoomed=${o}
                @pointermove=${r ? (c) => this._tooltip.handlePointerMove(c) : f}
                @pointerleave=${r ? () => this._tooltip.handlePointerLeave() : f}
              >
                ${n.map((c, d) => this._renderGraphGroup(c, d, s))}
                ${r ? this._tooltip.renderTooltip() : f}
              </div>` : this._data.loading ? f : g`<div class="empty">${M(this.hass, "empty")}</div>`}
      </div>
    `;
  }
  _renderEntityPickerUI() {
    if (!this._resolved?.showEntityPicker || !this._entityComponentsReady || !this._targetPickerLoadComplete) return f;
    let e = this._entityActionsEntityId ? this._targetSources().find((t) => t.entityId === this._entityActionsEntityId) : void 0;
    return ms({
      hass: this.hass,
      menuOpen: this._attributeMenuOpen,
      entityPickerOpen: this._entityPickerOpen,
      selectedEntityId: this._selectedEntityId,
      path: this._path,
      selectedSources: this._selectedSources,
      targetSelection: this._selectedTargets,
      targetPickerReady: this._targetPickerReady,
      disableTargetPickerWhileLoading: !0,
      targetEntityIds: this._targetEntityIds(),
      explicitTargetEntityIds: B(this._selectedTargets),
      draggingSourceId: this._draggingSourceId,
      resolved: this._activeResolvedConfig(),
      loading: this._data.loading,
      attributeSearch: this._attributeSearch,
      getItems: this._getEntityPickerItems,
      getAdditionalItems: this._getAdditionalEntityPickerItems,
      onEntityPickerOpened: () => this._onEntityPickerOpened(),
      onEntityPickerClosed: () => this._onEntityPickerClosed(),
      onEntitySelected: (t) => this._onEntitySelected(t),
      onTargetSelectionChanged: (t) => this._onTargetSelectionChanged(t),
      onEntityActionsOpen: (t, r, n) => this._openEntityActions(t, r, n),
      onEntityStateAdded: (t) => this._setExplicitTargetEntity(t, !0, !1),
      onEntityStateRemoved: (t) => this._setExplicitTargetEntity(t, !1, !1),
      onAttributeSearchChanged: (t) => {
        this._attributeSearch = t;
      },
      onSourceAdded: (t) => this._addSource(t),
      onSourceRemoved: (t) => this._removeSource(t),
      onSourceDragStart: (t, r) => this._onSourceDragStart(t, r),
      onSourceDragOver: (t, r) => this._onSourceDragOver(t, r),
      onSourceDragEnd: () => this._onSourceDragEnd(),
      onSourceDrop: (t, r) => this._onSourceDrop(t, r),
      sourceSettingsSourceId: this._sourceSettingsSourceId,
      sourceSettingsUnit: this._sourceSettingsSource()?.unit,
      sourceSettingsGroup: this._sourceSettingsSource() ? Ie(this._sourceSettingsSource()) : void 0,
      sourceSettingsNumeric: this._sourceSettingsSource()?.valueType === "number",
      sourceSettingsDecimals: this._sourceSettingsSource()?.decimals,
      entityActionsEntityId: this._entityActionsEntityId,
      onEntityActionsClose: () => this._closeEntityActions(),
      onEntityAttributesSelect: () => this._selectAttributesFromEntityActions(),
      entityActionsDecimals: this._entityActionsEntityId ? this._targetSettings[this._entityActionsEntityId]?.decimals : void 0,
      entityActionsUnit: e?.unit,
      entityActionsGroup: e ? Ie(e) : void 0,
      ...this._activeResolvedSeries().some((t) => t.id === `state:${this._entityActionsEntityId}`) ? {} : {
        onEntityDecimalsChanged: (t, r) => this._updateTargetSettings(t, { decimals: vi(r) }),
        onEntityUnitChanged: (t, r) => this._updateTargetSettings(t, { unit: r.trim() || void 0 }),
        onEntityGroupChanged: (t, r) => this._updateTargetSettings(t, { group: r.trim() || void 0 })
      },
      onSourceSettingsOpen: (t) => this._openSourceSettings(t),
      onSourceSettingsClose: () => {
        this._sourceSettingsSourceId = void 0;
      },
      onSourceSettingsDecimalsChanged: (t) => this._updateSourceSettings({ decimals: vi(t) }),
      onSourceSettingsUnitChanged: (t) => {
        let r = t.trim();
        this._updateSourceSettings({ unit: r || void 0 });
      },
      onSourceSettingsGroupChanged: (t) => {
        let r = t.trim();
        this._updateSourceSettings({
          group: r || void 0,
          scaleGroup: void 0
        });
      },
      onBreadcrumbClick: (t) => {
        this._path = t;
      },
      onCloseMenu: () => this._closeAttributeMenu()
    });
  }
  _rangePercent(e, t) {
    let r = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), n = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime(), s = Math.max(n - r, 1), a = e?.getTime() ?? t.getTime();
    return Math.round((a - r) / s * 1e3);
  }
  _loadedRangeMs() {
    let e = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), t = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime(), r = Math.max(t, e + 1);
    return {
      start: e,
      end: r,
      span: r - e
    };
  }
  _isViewRangeZoomed() {
    let e = this._loadedRangeMs(), t = this._effectiveViewRange();
    return t.end.getTime() - t.start.getTime() < e.span - 1;
  }
  _zoomGraphViewAt(e, t, r, n, s, a = 0.25, o = 4) {
    let l = this._effectiveViewRange(), c = n ?? l.start.getTime(), d = s ?? l.end.getTime(), h = Math.max(1, d - c), p = Math.max(1, h * Math.min(o, Math.max(a, t))), u = Math.max(0, Math.min(1, e)), m = c + u * h - u * p;
    this._setViewRangeMs(m, m + p, r);
  }
  _panGraphView(e, t, r, n) {
    if (t <= 0) return;
    let s = Math.max(1, n - r), a = r - e / t * s;
    this._setViewRangeMs(a, a + s, t);
  }
  _wheelDeltaPx(e) {
    return e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
  }
  _isTrackpadPinchWheel(e) {
    return e.deltaMode === 0 && Math.abs(e.deltaY) < Pc;
  }
  _onGraphWheel(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    let t = e.currentTarget;
    if (!(t instanceof HTMLElement)) return;
    let r = t.getBoundingClientRect();
    if (r.width <= 0) return;
    e.preventDefault(), e.stopPropagation();
    let n = (e.clientX - r.left) / r.width, s = this._isTrackpadPinchWheel(e), a = s ? Ec : Tc, o = Math.exp(this._wheelDeltaPx(e) * a);
    this._zoomGraphViewAt(n, o, r.width, void 0, void 0, s ? Ac : void 0, s ? Ic : void 0);
  }
  _onGraphPointerDown(e) {
    let t = e.currentTarget;
    if (t instanceof HTMLElement) {
      if (e.pointerType === "mouse") {
        if (e.button !== 0 || !this._isViewRangeZoomed()) return;
        let r = t.getBoundingClientRect();
        if (r.width <= 0) return;
        let n = this._effectiveViewRange();
        this._graphMouseDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startViewStart: n.start.getTime(),
          startViewEnd: n.end.getTime(),
          width: r.width,
          active: !1,
          target: t
        }, t.setPointerCapture(e.pointerId);
      } else if (e.pointerType === "touch" && (this._graphTouchPointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY
      }), this._graphTouchPointers.size === 2)) {
        for (let r of this._graphTouchPointers.keys()) t.setPointerCapture(r);
        this._startGraphTouchGesture(t);
      }
    }
  }
  _onGraphPointerMove(e) {
    e.pointerType === "mouse" && this._graphMouseDrag?.pointerId === e.pointerId ? this._moveGraphMouseDrag(e) : e.pointerType === "touch" && this._graphTouchPointers.has(e.pointerId) && (this._graphTouchPointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY
    }), this._moveGraphTouchGesture(e));
  }
  _onGraphPointerEnd(e) {
    this._graphMouseDrag?.pointerId === e.pointerId && this._endGraphMouseDrag(e.pointerId), e.pointerType === "touch" && (this._graphTouchPointers.delete(e.pointerId), this._graphTouchPointers.size < 2 && this._endGraphTouchGesture());
  }
  _moveGraphMouseDrag(e) {
    let t = this._graphMouseDrag;
    if (!t) return;
    let r = e.clientX - t.startX, n = e.clientY - t.startY;
    if (!t.active) {
      if (Math.max(Math.abs(r), Math.abs(n)) < Cc) return;
      if (Math.abs(n) > Math.abs(r)) {
        this._endGraphMouseDrag(e.pointerId);
        return;
      }
      t.active = !0, t.target.toggleAttribute("graph-dragging", !0), this._tooltip.handlePointerLeave();
    }
    e.preventDefault(), e.stopPropagation(), this._panGraphView(r, t.width, t.startViewStart, t.startViewEnd);
  }
  _endGraphMouseDrag(e) {
    let t = this._graphMouseDrag;
    t && (t.target.toggleAttribute("graph-dragging", !1), t.target.hasPointerCapture(e) && t.target.releasePointerCapture(e), this._graphMouseDrag = void 0);
  }
  _startGraphTouchGesture(e) {
    let t = this._graphTouchPair();
    if (!t) return;
    let r = e.getBoundingClientRect();
    if (r.width <= 0) return;
    let [n, s] = t, a = (n.x + s.x) / 2, o = (n.y + s.y) / 2, l = this._effectiveViewRange();
    this._graphTouchGesture = {
      mode: "pending",
      startCenterX: a,
      startCenterY: o,
      startDistanceX: Math.abs(n.x - s.x),
      startDistanceY: Math.abs(n.y - s.y),
      startViewStart: l.start.getTime(),
      startViewEnd: l.end.getTime(),
      width: r.width,
      anchorPercent: (a - r.left) / r.width,
      target: e
    };
  }
  _moveGraphTouchGesture(e) {
    let t = this._graphTouchGesture, r = this._graphTouchPair();
    if (!t || !r) return;
    let [n, s] = r, a = (n.x + s.x) / 2, o = (n.y + s.y) / 2, l = Math.abs(n.x - s.x), c = Math.abs(n.y - s.y), d = Math.abs(l - t.startDistanceX), h = Math.abs(a - t.startCenterX), p = Math.max(Math.abs(o - t.startCenterY), Math.abs(c - t.startDistanceY));
    if (t.mode === "pending") {
      let u = Math.max(d, h), m = Math.max(u, p), _ = Math.max(l, t.startDistanceX) >= Dc;
      if (m < Wr) return;
      if (p > u * zc) {
        t.mode = "scroll";
        return;
      }
      if (_ && d >= Wr && d >= h * 1.35) t.mode = "pinch";
      else {
        t.mode = "scroll";
        return;
      }
      this._tooltip.handlePointerLeave();
    }
    if (t.mode !== "scroll" && (e.preventDefault(), e.stopPropagation(), t.mode === "pinch")) {
      let u = (Math.max(1, l) - t.startDistanceX) / t.width;
      this._zoomGraphViewAt(t.anchorPercent, Math.exp(-u * Rc), t.width, t.startViewStart, t.startViewEnd, Oc, Lc);
    }
  }
  _graphTouchPair() {
    let e = Array.from(this._graphTouchPointers.values());
    if (!(e.length < 2)) return [e[0], e[1]];
  }
  _endGraphTouchGesture() {
    this._graphTouchGesture?.target.toggleAttribute("graph-dragging", !1), this._graphTouchGesture = void 0, this._graphTouchPointers.clear();
  }
  _resetGraphGestureState() {
    this._graphMouseDrag?.target.toggleAttribute("graph-dragging", !1), this._graphTouchGesture?.target.toggleAttribute("graph-dragging", !1), this._graphMouseDrag = void 0, this._graphTouchGesture = void 0, this._graphTouchPointers.clear();
  }
  _rangeSliderTrackWidthPx(e) {
    let t = (e?.closest(".range-slider-stack") ?? this.renderRoot.querySelector(".range-slider-stack"))?.getBoundingClientRect().width ?? 0;
    return t > 0 ? t : void 0;
  }
  _minViewRangeGapPx() {
    return window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? wc : bc;
  }
  _rangeThumbHalfWidthPx() {
    return (window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? Mc : kc) / 2;
  }
  _rangeThumbHitWidthPx() {
    return window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? $c : Sc;
  }
  _minViewSpanMs(e = this._rangeSliderTrackWidthPx()) {
    let { span: t } = this._loadedRangeMs(), r = this._minViewRangeGapPx(), n = Math.max(e ?? xc, r), s = Math.ceil(t * r / n), a = Math.min(6e4, Math.max(1, Math.floor(t / 1e3)));
    return Math.min(t, Math.max(1, s, a));
  }
  _minViewRangeStep(e) {
    let t = this._loadedRangeMs();
    return Math.max(1, Math.ceil(this._minViewSpanMs(e) / t.span * me));
  }
  _percentFromRangePointer(e, t) {
    return Math.round(Math.max(0, Math.min(t.width, e.clientX - t.left)) / t.width * me);
  }
  _setViewRangeMs(e, t, r) {
    let n = this._loadedRangeMs(), s = this._minViewSpanMs(r), a = Math.max(t - e, s), o = Math.min(a, n.span), l = Math.min(Math.max(e, n.start), n.end - o), c = l + o;
    this._viewStart = new Date(l), this._viewEnd = new Date(c), this.dispatchEvent(new CustomEvent("view-range-changed", {
      detail: {
        start: this._viewStart,
        end: this._viewEnd
      },
      bubbles: !0,
      composed: !0
    }));
  }
  _dateFromRangePercent(e) {
    let t = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), r = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime();
    return new Date(t + Math.max(0, Math.min(me, e)) / me * (r - t));
  }
  _formatRangeDate(e) {
    return e.toLocaleString(this._resolved?.language ?? void 0, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }
  _setViewRangePartPercent(e, t, r, n) {
    let s = this._effectiveViewRange(), a = this._rangePercent(s.start, s.start), o = this._rangePercent(s.end, s.end), l = this._minViewRangeStep(r), c;
    e === "start" ? (c = Math.min(Math.max(t, 0), o - l), n && (n.value = String(c)), this._setViewRangeMs(this._dateFromRangePercent(c).getTime(), s.end.getTime(), r)) : (c = Math.max(Math.min(t, me), a + l), n && (n.value = String(c)), this._setViewRangeMs(s.start.getTime(), this._dateFromRangePercent(c).getTime(), r));
  }
  _setViewRangePart(e, t) {
    let r = t.currentTarget;
    this._setViewRangePartPercent(e, Number(r.value), this._rangeSliderTrackWidthPx(r), r);
  }
  _startRangeSelectionDrag(e, t, r) {
    let n = t.getBoundingClientRect();
    if (n.width <= 0) return;
    let s = this._loadedRangeMs(), a = this._effectiveViewRange(), o = a.start.getTime(), l = a.end.getTime() - o;
    if (l >= s.span - 1) return;
    e.preventDefault(), e.stopPropagation();
    let c = e.clientX;
    t.setPointerCapture(e.pointerId), r.toggleAttribute("dragging", !0);
    let d = (p) => {
      p.preventDefault();
      let u = (p.clientX - c) / n.width * s.span, m = Math.min(Math.max(o + u, s.start), s.end - l);
      this._setViewRangeMs(m, m + l);
    }, h = () => {
      r.toggleAttribute("dragging", !1), t.removeEventListener("pointermove", d), t.removeEventListener("pointerup", h), t.removeEventListener("pointercancel", h);
    };
    t.addEventListener("pointermove", d), t.addEventListener("pointerup", h), t.addEventListener("pointercancel", h);
  }
  _startRangeThumbDrag(e, t, r, n) {
    e.preventDefault(), e.stopPropagation();
    let s = this._rangeSliderTrackWidthPx(t), a = (c) => {
      let d = t.getBoundingClientRect();
      d.width > 0 && this._setViewRangePartPercent(r, this._percentFromRangePointer(c, d), d.width);
    }, o = (c) => {
      c.preventDefault(), a(c);
    }, l = () => {
      t.removeEventListener("pointermove", o), t.removeEventListener("pointerup", l), t.removeEventListener("pointercancel", l);
    };
    t.setPointerCapture(e.pointerId), this._setViewRangePartPercent(r, n, s), t.addEventListener("pointermove", o), t.addEventListener("pointerup", l), t.addEventListener("pointercancel", l);
  }
  _onRangeSliderStackPointerDown(e) {
    if (e.button !== 0) return;
    let t = e.currentTarget, r = t.querySelector(".range-selection-hit");
    if (!(r instanceof HTMLElement)) return;
    let n = t.getBoundingClientRect();
    if (n.width <= 0) return;
    let s = this._effectiveViewRange(), a = this._rangePercent(s.start, s.start), o = this._rangePercent(s.end, s.end), l = a / me * n.width, c = o / me * n.width, d = Math.max(0, Math.min(n.width, e.clientX - n.left)), h = this._percentFromRangePointer(e, n), p = this._rangeThumbHalfWidthPx(), u = this._rangeThumbHitWidthPx(), m = l <= u, _ = c >= n.width - u, x = Math.max(0, l - u), $ = Math.min(n.width, l + (m ? u : p)), A = Math.max(0, c - (_ ? u : p)), K = Math.min(n.width, c + u);
    if (d > $ && d < A || $ >= A && d >= l && d <= c) {
      this._startRangeSelectionDrag(e, t, r);
      return;
    }
    let U = d >= x && d <= $ ? "start" : d >= A && d <= K ? "end" : Math.abs(d - l) <= Math.abs(d - c) ? "start" : "end";
    this._startRangeThumbDrag(e, t, U, h);
  }
  _resetViewRange() {
    this._resolved && (this._viewStart = this._resolved.startDate, this._viewEnd = this._rangeExtendsFuture() ? this._effectiveEndDate() : this._resolved.endDate, this.dispatchEvent(new CustomEvent("view-range-changed", {
      detail: {
        start: this._viewStart,
        end: this._viewEnd
      },
      bubbles: !0,
      composed: !0
    })));
  }
  _setRuntimeLineMode(e) {
    this._runtimeLineMode = e;
  }
  _exportData() {
    let e = this._effectiveViewRange(), t = this._buildRenderSeries().filter((l) => !this._hiddenSeriesIds.includes(l.id)).map((l) => ({
      id: l.id,
      entityId: l.id.startsWith("attr:") ? l.id.slice(5).split(":")[0] : l.id.replace(/^state:/, ""),
      attribute: l.id.startsWith("attr:") ? l.id.slice(5).split(":").slice(1).join(":") : void 0,
      label: l.label,
      unit: l.unit,
      decimals: Ar(this.hass, l.entity, l.id.startsWith("attr:"), l.decimals),
      valueType: l.valueType,
      lineMode: l.lineMode,
      showPoints: l.showPoints,
      pointRadius: l.pointRadius,
      scalePreference: l.scalePreference,
      color: l.color,
      points: l.points.filter((c) => c.time >= e.start.getTime() && c.time <= e.end.getTime()).map((c) => ({
        timestamp: new Date(c.time).toISOString(),
        value: c.value
      }))
    })), r = {
      format: "ha-better-history-series-v1",
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      loadedRange: {
        start: this._resolved?.startDate.toISOString(),
        end: (this._rangeExtendsFuture() ? this._effectiveEndDate() : this._resolved?.endDate)?.toISOString()
      },
      viewRange: {
        start: e.start.toISOString(),
        end: e.end.toISOString()
      },
      series: t
    }, n = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }), s = URL.createObjectURL(n), a = document.createElement("a"), o = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    a.href = s, a.download = `ha-better-history-${o}.json`, a.click(), URL.revokeObjectURL(s);
  }
  _importData() {
    let e = document.createElement("input");
    e.type = "file", e.accept = "application/json,.json", e.addEventListener("change", () => {
      let t = e.files?.[0];
      t && t.text().then((r) => this._applyImportedData(JSON.parse(r))).catch(() => this._data.setError("Invalid import file"));
    }, { once: !0 }), e.click();
  }
  _applyImportedData(e) {
    if (!this._isExportPayload(e)) {
      this._data.setError("Unsupported import format");
      return;
    }
    let t = this._parseImportedSeries(e.series ?? []);
    if (!t) {
      this._data.setError("Invalid import data");
      return;
    }
    let r = this._parseDate(e.viewRange?.start), n = this._parseDate(e.viewRange?.end), s = this._parseDate(e.loadedRange?.start) ?? r, a = this._parseDate(e.loadedRange?.end) ?? n;
    if (!r || !n || !s || !a || s.getTime() >= a.getTime()) {
      this._data.setError("Invalid import range");
      return;
    }
    this._importedSeriesMeta = t.meta, this._importedDataActive = !0, this._importedSources = t.series.map((l) => l.source), this._targetSettings = {}, this._selectedSources = [], this._selectedTargets = {}, this._removedConfigSourceIds = [], this._rangeStart = s, this._rangeEnd = a, this._viewStart = r, this._viewEnd = n, this._hiddenSeriesIds = [], this._prevClipX.clear(), this._chartRenderCache = void 0, this._graphGroupRenderCache = void 0;
    let o = Oe(this._importedSources);
    this._lastFetchKey = `${o}|${s.getTime()}|${a.getTime()}`, this._lastFetchSources = [...this._importedSources], this._data.setImportedSeries(t.series, s, a), this.dispatchEvent(new CustomEvent("data-imported", {
      detail: {
        start: s,
        end: a,
        seriesCount: t.series.length
      },
      bubbles: !0,
      composed: !0
    }));
  }
  _isExportPayload(e) {
    return typeof e == "object" && !!e && e.format === "ha-better-history-series-v1";
  }
  _parseImportedSeries(e) {
    let t = [], r = /* @__PURE__ */ new Map();
    for (let n of e) {
      if (typeof n != "object" || !n) return;
      let s = n, a = typeof s.id == "string" && s.id.trim() !== "" ? s.id : void 0, o = typeof s.entityId == "string" && s.entityId.trim() !== "" ? s.entityId : void 0, l = typeof s.label == "string" && s.label.trim() !== "" ? s.label : a, c = s.valueType === "number" || s.valueType === "boolean" || s.valueType === "string" ? s.valueType : void 0, d = Array.isArray(s.points) ? s.points : void 0;
      if (!a || !o || !l || !c || !d) return;
      let h = typeof s.attribute == "string" && s.attribute.trim() !== "" ? s.attribute : void 0, p = {
        id: a,
        kind: h ? "entity_attribute" : "entity_state",
        entityId: o,
        label: l,
        path: h?.split("."),
        valueType: c,
        unit: typeof s.unit == "string" ? s.unit : void 0,
        decimals: $e(s.decimals),
        scalePreference: s.scalePreference === "primary" || s.scalePreference === "secondary" ? s.scalePreference : "auto"
      }, u = d.map((m) => this._parseImportedPoint(m, c)).filter((m) => m !== void 0).sort((m, _) => m.time - _.time);
      t.push({
        source: p,
        points: u
      }), r.set(a, {
        color: typeof s.color == "string" && s.color.trim() !== "" ? s.color : void 0,
        lineMode: s.lineMode === "line" || s.lineMode === "column" || s.lineMode === "stair" ? s.lineMode : void 0,
        scalePreference: s.scalePreference === "primary" || s.scalePreference === "secondary" ? s.scalePreference : void 0,
        showPoints: s.showPoints === !0,
        pointRadius: is(s.pointRadius)
      });
    }
    return {
      series: t,
      meta: r
    };
  }
  _parseImportedPoint(e, t) {
    if (typeof e != "object" || !e) return;
    let r = e, n = Date.parse(String(r.timestamp ?? "")), s = r.value;
    if (Number.isFinite(n) && (t === "number" && typeof s == "number" && Number.isFinite(s) || t === "boolean" && typeof s == "boolean" || t === "string" && typeof s == "string")) return {
      time: n,
      value: s
    };
  }
  _parseDate(e) {
    if (typeof e != "string") return;
    let t = Date.parse(e);
    return Number.isFinite(t) ? new Date(t) : void 0;
  }
  _renderToolsPanel() {
    if (!this.toolsOpen || !this._resolved || this._lastGraphVisible === !1) return f;
    let e = this._effectiveViewRange(), t = this._rangePercent(e.start, this._resolved.startDate), r = this._rangePercent(e.end, this._resolved.endDate), n = this._defaultLineMode(), s = this._showTimeRangeSelector(), a = this._showLineModeButtons(), o = this._showExportButton(), l = this._showImportButton();
    return !s && !a && !o && !l ? f : g`
      <div class="tools-panel">
        <div class="tool-range">
          <div class="tool-range-row">
            ${s ? g`
                <div class="tool-range-control">
                  <div class="range-values">
                    <span>${this._formatRangeDate(e.start)}</span>
                    <span>${this._formatRangeDate(e.end)}</span>
                  </div>
                  <div
                    class="range-slider-stack"
                    @pointerdown=${(c) => this._onRangeSliderStackPointerDown(c)}
                  >
                    <div
                      class="range-selection"
                      style="left:${t / 10}%;right:${100 - r / 10}%;"
                    ></div>
                    <div
                      class="range-selection-hit"
                      style="left:${t / 10}%;right:${100 - r / 10}%;"
                    ></div>
                    <input class="range-slider" type="range" min="0" max="1000" .value=${String(t)} @input=${(c) => this._setViewRangePart("start", c)} />
                    <input class="range-slider" type="range" min="0" max="1000" .value=${String(r)} @input=${(c) => this._setViewRangePart("end", c)} />
                  </div>
                </div>
                <button
                  class="tool-action-button tool-reset-button"
                  title=${M(this.hass, "reset_zoom")}
                  aria-label=${M(this.hass, "reset_zoom")}
                  @click=${() => this._resetViewRange()}
                >
                  <ha-icon .icon=${"mdi:restore"}></ha-icon>
                </button>
              ` : f}
            <div class="tool-actions">
              ${a ? g`
                <div class="mode-switch" role="group" aria-label=${M(this.hass, "line_mode")}>
                  ${[
      [
        "stair",
        "mdi:stairs",
        "mode_stair"
      ],
      [
        "line",
        "mdi:chart-line",
        "mode_line"
      ],
      [
        "column",
        "mdi:chart-bar",
        "mode_column"
      ]
    ].map(([c, d, h]) => g`
                    <button
                      class="mode-button"
                      ?active=${n === c}
                      title=${M(this.hass, h)}
                      @click=${() => this._setRuntimeLineMode(c)}
                    >
                      <ha-icon .icon=${d}></ha-icon>
                    </button>
                  `)}
                </div>
              ` : f}
              ${o ? g`
                  <button
                    class="tool-action-button"
                    title=${M(this.hass, "export_data")}
                    aria-label=${M(this.hass, "export_data")}
                    @click=${() => this._exportData()}
                  >
                    <ha-icon .icon=${"mdi:download"}></ha-icon>
                  </button>
                ` : f}
              ${l ? g`
                  <button
                    class="tool-action-button"
                    title=${M(this.hass, "import_data")}
                    aria-label=${M(this.hass, "import_data")}
                    ?disabled=${this._hasForcedConfigSeries()}
                    @click=${() => this._importData()}
                  >
                    <ha-icon .icon=${"mdi:upload"}></ha-icon>
                  </button>
                ` : f}
            </div>
          </div>
        </div>
      </div>
    `;
  }
  _queueGraphVisible(e) {
    this._pendingGraphVisible = e;
  }
  _emitGraphVisibilityState() {
    let e = this._pendingGraphVisible;
    e !== void 0 && this._lastGraphVisible !== e && (this._lastGraphVisible = e, this.dispatchEvent(new CustomEvent("graph-visibility-changed", {
      detail: { visible: e },
      bubbles: !0,
      composed: !0
    })), this.requestUpdate());
  }
  render() {
    let e = this._resolved?.width ?? "100%", t = this._resolved?.backgroundColor ?? "transparent", r = this._resolved?.title?.trim(), n = [
      this._resolved?.titleFontFamily ? `font-family:${this._resolved.titleFontFamily};` : "",
      this._resolved?.titleFontSize ? `font-size:${this._resolved.titleFontSize};` : "",
      this._resolved?.titleColor ? `color:${this._resolved.titleColor};` : ""
    ].join(""), s = this._hasVisibleControls(), a = s || this.toolsOpen && this._lastGraphVisible !== !1;
    return g`
      <div class="root" style="width:${e};background:${t};">
        ${r ? g`<div class="graph-title" style=${n}>${r}</div>` : f}
        <div class="chart-layout">
          ${a ? g`<div class="surface-header">
                ${s ? g`<div class="controls-bar">
                      ${this._renderDatePicker()}
                      ${this._renderEntityPickerUI()}
                    </div>` : f}
                ${this._renderToolsPanel()}
              </div>` : f}
          <div class="chart-area">
            ${this._renderChartBody()}
          </div>
        </div>
      </div>
      <span class="axis-touch-drag-preview"></span>
    `;
  }
  _toggleSeries(e) {
    let t = !this._hiddenSeriesIds.includes(e);
    this._hiddenSeriesIds = t ? [...this._hiddenSeriesIds, e] : this._hiddenSeriesIds.filter((r) => r !== e), this.dispatchEvent(new CustomEvent("series-toggled", {
      detail: {
        id: e,
        hidden: t
      },
      bubbles: !0,
      composed: !0
    }));
  }
  _hasVisibleControls() {
    return this.showControls && (this._resolved?.showDatePicker === !0 && this._datePickerReady || this._resolved?.showEntityPicker === !0 && this._entityComponentsReady);
  }
  _renderDatePicker() {
    return !this._resolved?.showDatePicker || !this._datePickerReady ? f : $l({
      hass: this.hass,
      startDate: this._resolved.startDate,
      endDate: this._resolved.endDate,
      onChange: (e, t) => this._onDateRangeChanged(e, t),
      onOpen: () => this._onDatePickerOpened(),
      onClose: () => this._onDatePickerClosed()
    });
  }
  _positionEntityMenu() {
    let e = this.renderRoot?.querySelector(".target-picker, .entity-trigger"), t = this.renderRoot?.querySelector(".entity-menu");
    if (!e || !t) return;
    t.style.top = "0", t.style.left = "0", t.style.right = "", t.style.width = "", t.style.maxHeight = "";
    let r = t.getBoundingClientRect(), n = e.getBoundingClientRect(), s = this.getBoundingClientRect(), a = s.left + 8, o = s.right - 8, l = o - a, c = Math.min(420, l);
    t.style.width = `${c}px`;
    let d;
    window.matchMedia("(hover: hover) and (pointer: fine)").matches ? (d = n.left, d = Math.min(d, o - c), d = Math.max(d, a)) : (d = a, t.style.width = `${l}px`);
    let h = window.visualViewport, p = h?.offsetTop ?? 0, u = p + (h?.height ?? window.innerHeight) - 8 - n.bottom - 6, m = n.top - p - 8 - 6, _ = u < Math.min(t.scrollHeight || t.offsetHeight || 420, 420) && m > u, x = Math.min(Math.max(_ ? m : u, 120), 420), $ = _ ? Math.max(p + 8, n.top - 6 - x) : n.bottom + 6;
    t.style.maxHeight = `${x}px`, t.style.top = `${$ - r.top}px`, t.style.left = `${d - r.left}px`, t.style.right = "";
  }
  _positionSourceSettingsPopover() {
    let e = this._sourceSettingsSourceId;
    if (!e) return;
    let t = this.renderRoot?.querySelector("[data-source-settings-popover]"), r = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((m) => m.dataset.sourceId === e);
    if (!t || !r) return;
    t.style.top = "0", t.style.left = "0", t.style.right = "";
    let n = t.getBoundingClientRect(), s = r.getBoundingClientRect(), a = this.getBoundingClientRect(), o = Math.min(280, Math.max(220, a.width - 16));
    t.style.width = `${o}px`;
    let l = a.left + 8, c = a.right - 8, d = Math.max(l, Math.min(s.left, c - o)), h = s.bottom + 6, p = s.top - t.offsetHeight - 6, u = h + t.offsetHeight <= window.innerHeight - 8 ? h : Math.max(8, p);
    t.style.left = `${d - n.left}px`, t.style.top = `${u - n.top}px`;
  }
  _openEntityActions(e, t, r) {
    if (!this.hass?.states[e] || !B(this._selectedTargets).includes(e)) return !1;
    let n = t.getBoundingClientRect();
    return this._sourceSettingsSourceId = void 0, this._entityActionsAnchorRect = {
      left: n.left,
      top: n.top,
      right: n.right,
      bottom: n.bottom,
      width: n.width,
      height: n.height
    }, this._entityActionsEntityId = e, !0;
  }
  _closeEntityActions() {
    this._entityActionsEntityId = void 0, this._entityActionsAnchorRect = void 0;
  }
  _selectAttributesFromEntityActions() {
    let e = this._entityActionsEntityId;
    e && (this._closeEntityActions(), this._openAttributeMenu(e));
  }
  _positionEntityActionsPopover() {
    let e = this._entityActionsAnchorRect, t = this.renderRoot.querySelector("[data-entity-actions-popover]");
    if (!e || !t) return;
    t.style.top = "0", t.style.left = "0";
    let r = t.getBoundingClientRect(), n = window.visualViewport, s = n?.offsetLeft ?? 0, a = n?.offsetTop ?? 0, o = s + (n?.width ?? window.innerWidth), l = a + (n?.height ?? window.innerHeight), c = t.offsetWidth, d = t.offsetHeight, h = Math.max(s + 8, Math.min(e.left, o - 8 - c)), p = e.bottom + 6, u = e.top - 6 - d, m = p + d <= l - 8 ? p : u, _ = Math.max(a + 8, Math.min(m, l - 8 - d));
    t.style.left = `${h - r.left}px`, t.style.top = `${_ - r.top}px`;
  }
  _closeAttributeMenu() {
    this._closeBrowserHistoryLayer("attribute-picker", () => this._closePickerOverlay());
  }
  _onEntitySelected(e) {
    this._selectingEntityForAttributeMenu = !0, this._entityPickerOpen = !1, this._openAttributeMenu(e), queueMicrotask(() => {
      this._selectingEntityForAttributeMenu = !1;
    });
  }
  _onEntityPickerOpened() {
    (!this._entityPickerOpen || this._attributeMenuOpen) && (this._entityPickerOpen = !0, this._attributeMenuOpen = !1, this._pushBrowserHistoryLayer("target-picker"), this._targetPickerReady || Mt().then((e) => {
      this._targetPickerReady = e && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
    }));
  }
  _onEntityPickerClosed() {
    this._pendingAttributeEntityId ? (this._entityPickerOpen = !1, this._schedulePendingAttributeMenu()) : this._selectingEntityForAttributeMenu ? this._entityPickerOpen = !1 : this._closeBrowserHistoryLayer("target-picker", () => {
      this._entityPickerOpen = !1;
    });
  }
  _openAttributeMenu(e) {
    new Set(this._pickerEntities().map((t) => t.entity_id)).has(e) || (this._customEntityIds = [...this._customEntityIds, e]), this._selectedEntityId = e, this._path = [], this._attributeSearch = "", this._attributeMenuOpen = !0, this._browserHistoryEntry()?.layer === "target-picker" ? this._replaceBrowserHistoryLayer("attribute-picker") : this._pushBrowserHistoryLayer("attribute-picker");
  }
  _openPendingAttributeMenu() {
    let e = this._pendingAttributeEntityId;
    return e ? (this._pendingAttributeEntityId = void 0, this._entityPickerOpen = !1, this._openAttributeMenu(e), !0) : !1;
  }
  _schedulePendingAttributeMenu() {
    this._pendingAttributeEntityId && (this._pendingAttributeOpenTimer !== void 0 && clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = setTimeout(() => {
      this._pendingAttributeOpenTimer = void 0, this._openPendingAttributeMenu();
    }, Uc));
  }
  _onTargetSelectionChanged(e, t = !0) {
    let r = this._selectedTargets, n = R(e), s = new Set(B(r)), a = B(n), o = a.filter((m) => !s.has(m)), l = t && o.length === 1 && !ds(r, n) ? o[0] : void 0, c = l ? R({
      ...n,
      entity_id: a.filter((m) => m !== l)
    }) : n, d = B(c), h = new Set(this.hass ? tt(this.hass, r) : []);
    this._selectedTargets = c, this._entityActionsEntityId && !d.includes(this._entityActionsEntityId) && this._closeEntityActions();
    let p = this.hass ? tt(this.hass, c) : [], u = new Set(p);
    this._targetSettings = Object.fromEntries(Object.entries(this._targetSettings).filter(([m]) => u.has(m))), l && (this._pendingAttributeEntityId = l, this._schedulePendingAttributeMenu());
    for (let m of d.filter((_) => !s.has(_))) {
      if (t) continue;
      let _ = this.hass?.states[m] ? Se(this.hass.states[m]) : void 0;
      _ && this._emitSeriesEvent("series-added", { source: _ });
    }
    for (let m of B(r)) !d.includes(m) && h.has(m) && !u.has(m) && this._emitSeriesEvent("series-removed", { sourceId: `state:${m}` });
    this.dispatchEvent(new CustomEvent("target-selection-changed", {
      detail: {
        targets: c,
        entityIds: p
      },
      bubbles: !0,
      composed: !0
    }));
  }
  _setExplicitTargetEntity(e, t, r = !0) {
    let n = B(this._selectedTargets), s = t ? [.../* @__PURE__ */ new Set([...n, e])] : n.filter((a) => a !== e);
    this._onTargetSelectionChanged({
      ...this._selectedTargets,
      entity_id: s
    }, r);
  }
  _emitSeriesEvent(e, t) {
    this.dispatchEvent(new CustomEvent(e, {
      detail: t,
      bubbles: !0,
      composed: !0
    }));
  }
  _isEventInsideAttributeOverlay(e) {
    let t = e.composedPath(), r = this.renderRoot?.querySelector(".entity-menu");
    if (r && this._pathContainsElement(t, r)) return !0;
    let n = this.renderRoot?.querySelector(".target-picker, .entity-trigger");
    if (n && this._pathContainsElement(t, n) || Array.from(this.renderRoot?.querySelectorAll(".target-chip") ?? []).some((o) => this._pathContainsElement(t, o))) return !0;
    let s = this.renderRoot?.querySelector("[data-source-settings-popover]");
    if (s && this._pathContainsElement(t, s)) return !0;
    let a = this.renderRoot?.querySelector("[data-entity-actions-popover]");
    if (a && this._pathContainsElement(t, a)) return !0;
    if (this._sourceSettingsSourceId) {
      let o = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((l) => l.dataset.sourceId === this._sourceSettingsSourceId);
      if (o && this._pathContainsElement(t, o)) return !0;
    }
    for (let o of t) {
      if (o === this) break;
      if (!(o instanceof HTMLElement)) continue;
      let l = o.localName;
      if (l === "ha-generic-picker" || l === "ha-target-picker" || l === "ha-combo-box" || l === "ha-picker-combo-box" || l === "wa-popover" || l === "vaadin-combo-box-overlay" || l === "mwc-menu-surface" || l === "md-menu") return !0;
    }
    return !1;
  }
  _pathContainsElement(e, t) {
    return e.some((r) => r instanceof Node && t.contains(r));
  }
  _sourceWithAttributeUnit(e) {
    if (e.kind !== "entity_attribute" || !e.path || e.unit) return e;
    if (e.entityId.startsWith("climate.") && e.path.length === 1 && Ye.has(e.path[0])) {
      let n = this._climateTemperatureUnit(e.entityId);
      if (n) return {
        ...e,
        unit: n
      };
    }
    let t = ts(e.path, this.attributeUnits ?? this.config?.attributeUnits), r = es(t) ? this._resolvedTemperatureUnit() ?? t : t;
    return !r || e.unit === r ? e : {
      ...e,
      unit: r
    };
  }
  _climateTemperatureUnit(e) {
    let t = this.hass?.states[e], r = t?.attributes.temperature_unit;
    if (typeof r == "string" && r !== "") return r;
    let n = t?.attributes.unit_of_measurement;
    if (typeof n == "string" && n !== "") return n;
    let s = this.hass?.config?.unit_system?.temperature;
    return typeof s == "string" && s !== "" ? s : void 0;
  }
  _expandedSelectedSources(e) {
    if (e.kind !== "entity_state" || !e.entityId.startsWith("climate.")) return [this._sourceWithAttributeUnit(e)];
    let t = this.hass?.states[e.entityId];
    if (!t) return [this._sourceWithAttributeUnit(e)];
    let r = this._climateTemperatureUnit(e.entityId), n = jc.map((s) => {
      let a = je(t, [s]), o = {
        id: `attr:${e.entityId}:${s}`,
        kind: "entity_attribute",
        entityId: e.entityId,
        label: s,
        path: [s],
        valueType: s === "hvac_action" ? "string" : "number",
        unit: Ye.has(s) ? r : void 0,
        scalePreference: e.scalePreference
      }, l = a ?? o, c = Ie(e);
      return Ye.has(s) && r ? {
        ...l,
        unit: r,
        group: c,
        scalePreference: e.scalePreference
      } : Ye.has(s) ? {
        ...l,
        group: c,
        scalePreference: e.scalePreference
      } : {
        ...l,
        scalePreference: e.scalePreference
      };
    });
    return [this._sourceWithAttributeUnit(e), ...n.map((s) => this._sourceWithAttributeUnit(s))];
  }
  _addSource(e) {
    if (this._resolved?.series.find((r) => r.id === e.id && r.forced === !1 && this._removedConfigSourceIds.includes(r.id))) {
      this._removedConfigSourceIds = this._removedConfigSourceIds.filter((r) => r !== e.id), this._hiddenSeriesIds = this._hiddenSeriesIds.filter((r) => r !== e.id);
      return;
    }
    if (e.kind === "entity_state") {
      this._setExplicitTargetEntity(e.entityId, !0, !1);
      return;
    }
    if (this._selectedSources.some((r) => r.id === e.id) || this._pendingAddedSources.some((r) => r.id === e.id) || (this._resolved?.series ?? []).some((r) => r.id === e.id)) return;
    let t = this._sourceWithAttributeUnit(e);
    this._pendingAddedSources = [...this._pendingAddedSources, t], this.dispatchEvent(new CustomEvent("series-added", {
      detail: { source: t },
      bubbles: !0,
      composed: !0
    })), this._sourceAddBatchTimer !== void 0 && clearTimeout(this._sourceAddBatchTimer), this._sourceAddBatchTimer = setTimeout(() => this._flushPendingAddedSources(), vc);
  }
  _flushPendingAddedSources() {
    if (this._sourceAddBatchTimer = void 0, this._pendingAddedSources.length === 0) return;
    let e = new Set(this._selectedSources.map((r) => r.id)), t = this._pendingAddedSources.filter((r) => !e.has(r.id));
    this._pendingAddedSources = [], t.length !== 0 && (this._selectedSources = [...this._selectedSources, ...t], this.requestUpdate());
  }
  _removeSource(e) {
    let t = this._selectedSources.find((r) => r.id === e);
    if (this._pendingAddedSources = this._pendingAddedSources.filter((r) => r.id !== e), this._sourceSettingsSourceId === e && (this._sourceSettingsSourceId = void 0), this._activeResolvedSeries().find((r) => r.id === e && r.forced === !1)) this._removedConfigSourceIds = [...this._removedConfigSourceIds, e], this._hiddenSeriesIds = this._hiddenSeriesIds.filter((r) => r !== e), this._data.removeSources([e]), this.dispatchEvent(new CustomEvent("series-removed", {
      detail: { sourceId: e },
      bubbles: !0,
      composed: !0
    }));
    else if (e.startsWith("state:")) {
      let r = e.slice(6);
      B(this._selectedTargets).includes(r) && this._setExplicitTargetEntity(r, !1);
    } else t && !this._isDefaultSource(t) && (this._selectedSources = this._selectedSources.filter((r) => r.id !== e), this._hiddenSeriesIds = this._hiddenSeriesIds.filter((r) => r !== e), this.dispatchEvent(new CustomEvent("series-removed", {
      detail: { sourceId: e },
      bubbles: !0,
      composed: !0
    })), this.requestUpdate());
  }
  _sourceSettingsSource() {
    return this._selectedSources.find((e) => e.id === this._sourceSettingsSourceId);
  }
  _openSourceSettings(e) {
    (e.kind === "entity_attribute" || e.kind === "entity_state") && (this._closeEntityActions(), this._sourceSettingsSourceId = e.id);
  }
  _updateTargetSettings(e, t) {
    if (!B(this._selectedTargets).includes(e)) return;
    let r = Object.fromEntries(Object.entries({
      ...this._targetSettings[e],
      ...t
    }).filter(([, s]) => s !== void 0)), n = { ...this._targetSettings };
    Object.keys(r).length === 0 ? delete n[e] : n[e] = r, this._targetSettings = n;
  }
  _updateSourceSettings(e) {
    let t = this._sourceSettingsSourceId;
    t && (this._selectedSources = this._selectedSources.map((r) => r.id === t ? {
      ...r,
      ...e
    } : r), this.requestUpdate());
  }
  _onSourceDragStart(e, t) {
    let r = this._selectedSources.find((n) => n.id === e);
    !r || this._isDefaultSource(r) ? t.preventDefault() : (this._draggingSourceId = e, this._dragStartSourceIds = this._selectedSources.map((n) => n.id), this._dragDropCommitted = !1, t.dataTransfer?.setData("text/plain", e), t.dataTransfer && (t.dataTransfer.effectAllowed = "move"));
  }
  _onSourceDragEnd() {
    if (!this._dragDropCommitted && this._dragStartSourceIds) {
      let e = new Map(this._dragStartSourceIds.map((t, r) => [t, r]));
      this._selectedSources = [...this._selectedSources].sort((t, r) => (e.get(t.id) ?? 2 ** 53 - 1) - (e.get(r.id) ?? 2 ** 53 - 1));
    }
    this._draggingSourceId = void 0, this._dragStartSourceIds = void 0, this._dragDropCommitted = !1;
  }
  _onSourceDragOver(e, t) {
    t.preventDefault(), t.stopPropagation(), t.dataTransfer && (t.dataTransfer.dropEffect = "move");
    let r = this._draggingSourceId ?? t.dataTransfer?.getData("text/plain");
    r && this._previewSourceOrder(r, e);
  }
  _onSourceDrop(e, t) {
    t.preventDefault(), t.stopPropagation();
    let r = this._draggingSourceId ?? t.dataTransfer?.getData("text/plain");
    r && (this._previewSourceOrder(r, e), this._dragDropCommitted = !0, this.dispatchEvent(new CustomEvent("series-reordered", {
      detail: { sourceIds: this._selectedSources.map((n) => n.id) },
      bubbles: !0,
      composed: !0
    })), this.requestUpdate());
  }
  _previewSourceOrder(e, t) {
    if (e === t) return;
    let r = this._selectedSources.find((o) => o.id === e);
    if (!r || this._isDefaultSource(r)) return;
    let n = this._selectedSources.filter((o) => o.id !== e), s = t ? n.findIndex((o) => o.id === t) : n.length;
    if (s < 0) return;
    let a = [
      ...n.slice(0, s),
      r,
      ...n.slice(s)
    ];
    a.map((o) => o.id).join("|") !== this._selectedSources.map((o) => o.id).join("|") && (this._selectedSources = a, this.requestUpdate());
  }
}, Ne.styles = as, Ne);
v([k({ attribute: !1 })], w.prototype, "hass", void 0), v([S()], w.prototype, "_targetSettings", void 0), v([k({ attribute: !1 })], w.prototype, "config", void 0), v([k({ attribute: !1 })], w.prototype, "entities", void 0), v([k({ attribute: !1 })], w.prototype, "attributeUnits", void 0), v([k({ type: Number })], w.prototype, "hours", void 0), v([k({ attribute: !1 })], w.prototype, "startDate", void 0), v([k({ attribute: !1 })], w.prototype, "endDate", void 0), v([k({
  type: Boolean,
  attribute: "show-date-picker"
})], w.prototype, "showDatePicker", void 0), v([k({
  type: Boolean,
  attribute: "show-entity-picker"
})], w.prototype, "showEntityPicker", void 0), v([k({
  type: Boolean,
  attribute: "show-import-button"
})], w.prototype, "showImportButton", void 0), v([k({
  type: Boolean,
  attribute: "show-export-button"
})], w.prototype, "showExportButton", void 0), v([k({
  type: Boolean,
  attribute: "show-time-range-selector"
})], w.prototype, "showTimeRangeSelector", void 0), v([k({
  type: Boolean,
  attribute: "show-line-mode-buttons"
})], w.prototype, "showLineModeButtons", void 0), v([k({
  type: Boolean,
  attribute: "show-legend"
})], w.prototype, "showLegend", void 0), v([k({
  type: Boolean,
  attribute: "show-tooltip"
})], w.prototype, "showTooltip", void 0), v([k({
  type: Boolean,
  attribute: "show-grid"
})], w.prototype, "showGrid", void 0), v([k({
  type: Boolean,
  attribute: "show-scale"
})], w.prototype, "showScale", void 0), v([k({
  type: Boolean,
  attribute: "auto-scale-split"
})], w.prototype, "autoScaleSplit", void 0), v([k({
  type: Boolean,
  attribute: "show-controls"
})], w.prototype, "showControls", void 0), v([k()], w.prototype, "width", void 0), v([k()], w.prototype, "height", void 0), v([k({ attribute: "line-mode" })], w.prototype, "lineMode", void 0), v([k({ attribute: "line-width" })], w.prototype, "lineWidth", void 0), v([k({ attribute: "background-color" })], w.prototype, "backgroundColor", void 0), v([k({ attribute: "graph-title" })], w.prototype, "graphTitle", void 0), v([k({ attribute: "title-font-family" })], w.prototype, "titleFontFamily", void 0), v([k({ attribute: "title-font-size" })], w.prototype, "titleFontSize", void 0), v([k({ attribute: "title-color" })], w.prototype, "titleColor", void 0), v([k()], w.prototype, "language", void 0), v([k({
  type: Boolean,
  attribute: "debug-performance"
})], w.prototype, "debugPerformance", void 0), v([k({
  type: Boolean,
  attribute: "tools-open"
})], w.prototype, "toolsOpen", void 0), v([S()], w.prototype, "_resolved", void 0), v([S()], w.prototype, "_hiddenSeriesIds", void 0), v([S()], w.prototype, "_rangeStart", void 0), v([S()], w.prototype, "_rangeEnd", void 0), v([S()], w.prototype, "_viewStart", void 0), v([S()], w.prototype, "_viewEnd", void 0), v([S()], w.prototype, "_liveNow", void 0), v([S()], w.prototype, "_datePickerReady", void 0), v([S()], w.prototype, "_entityComponentsReady", void 0), v([S()], w.prototype, "_targetPickerReady", void 0), v([S()], w.prototype, "_targetPickerLoadComplete", void 0), v([S()], w.prototype, "_runtimeLineMode", void 0), v([S()], w.prototype, "_attributeMenuOpen", void 0), v([S()], w.prototype, "_attributeSearch", void 0), v([S()], w.prototype, "_selectedEntityId", void 0), v([S()], w.prototype, "_path", void 0), v([S()], w.prototype, "_selectedSources", void 0), v([S()], w.prototype, "_selectedTargets", void 0), v([S()], w.prototype, "_removedConfigSourceIds", void 0), v([S()], w.prototype, "_scalePreferences", void 0), v([S()], w.prototype, "_customEntityIds", void 0), v([S()], w.prototype, "_entityPickerOpen", void 0), v([S()], w.prototype, "_datePickerOpen", void 0), v([S()], w.prototype, "_draggingSourceId", void 0), v([S()], w.prototype, "_draggingAxisSeriesId", void 0), v([S()], w.prototype, "_axisDropTarget", void 0), v([S()], w.prototype, "_sourceSettingsSourceId", void 0), v([S()], w.prototype, "_entityActionsEntityId", void 0), v([S()], w.prototype, "_pendingAddedSources", void 0), v([S()], w.prototype, "_importedDataActive", void 0), v([S()], w.prototype, "_containerWidth", void 0), v([S()], w.prototype, "_chartSurfaceHeight", void 0), v([S()], w.prototype, "_chartSurfaceConstrained", void 0);
var Zr = "haBetterHistory", Xc = 50;
function Yc(i) {
  return i?.group ?? i?.scaleGroup;
}
var Fe, D = (Fe = class extends we {
  constructor(...e) {
    super(...e), this.browserHistory = !0, this._selectedSources = [], this._selectedTargets = {}, this._attributeMenuOpen = !1, this._entityPickerOpen = !1, this._entitySearch = "", this._path = [], this._attributeSearch = "", this._componentsReady = !1, this._targetPickerReady = !1, this._targetPickerLoadComplete = !1, this._customEntityIds = [], this._browserHistoryInstanceId = `abh-picker-${Math.random().toString(36).slice(2)}`, this._lastPointerDownInside = !1, this._syncingBrowserHistory = !1, this._selectingEntityForAttributeMenu = !1, this._handleDocumentPointerDown = (t) => {
      this._lastPointerDownInside = this._isEventInsideAttributeOverlay(t), (this._attributeMenuOpen || this._sourceSettingsSourceId) && (this._lastPointerDownInside || (t.stopPropagation(), t.stopImmediatePropagation()));
    }, this._handleDocumentClick = (t) => {
      if (!this._attributeMenuOpen && !this._entityPickerOpen && !this._sourceSettingsSourceId) {
        this._lastPointerDownInside = !1;
        return;
      }
      let r = this._lastPointerDownInside;
      this._lastPointerDownInside = !1, r || this._isEventInsideAttributeOverlay(t) || (this._sourceSettingsSourceId ? (t.preventDefault(), t.stopPropagation(), t.stopImmediatePropagation(), this._sourceSettingsSourceId = void 0) : this._entityPickerOpen && !this._attributeMenuOpen ? this._closeBrowserHistoryLayer("target-picker", () => {
        this._entityPickerOpen = !1, this._entitySearch = "";
      }) : (t.preventDefault(), t.stopPropagation(), t.stopImmediatePropagation(), this._closeAttributeMenu()));
    }, this._handleBrowserPopState = (t) => {
      let r = this._browserHistoryEntry(t.state);
      this._syncingBrowserHistory = !0;
      try {
        if (!r) {
          this._closePickerOverlay();
          return;
        }
        this._entityPickerOpen = r.layer === "target-picker", this._attributeMenuOpen = r.layer === "attribute-picker", r.layer !== "attribute-picker" && (this._attributeSearch = "");
      } finally {
        this._syncingBrowserHistory = !1;
      }
    }, this._getItems = () => Et(this.hass), this._getAdditionalItems = (t) => {
      if (!this.hass || !t?.trim()) return [];
      let r = new Set(this._pickerEntities().map((n) => n.entity_id));
      return ps(Et(this.hass, Object.values(this.hass.states).filter((n) => n !== void 0).filter((n) => !r.has(n.entity_id))), t);
    };
  }
  connectedCallback() {
    super.connectedCallback(), document.addEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.addEventListener("click", this._handleDocumentClick, !0), window.addEventListener("popstate", this._handleBrowserPopState), gs().then(() => {
      this._componentsReady = Wi();
    }), Mt().then((e) => {
      this._targetPickerReady = e && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
    });
  }
  disconnectedCallback() {
    super.disconnectedCallback(), document.removeEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.removeEventListener("click", this._handleDocumentClick, !0), window.removeEventListener("popstate", this._handleBrowserPopState), this._pendingAttributeOpenTimer !== void 0 && (clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = void 0);
  }
  willUpdate(e) {
    e.has("initialSources") && this.initialSources && (this._selectedSources = [...this.initialSources]), (e.has("_attributeMenuOpen") && this._attributeMenuOpen || e.has("_entityPickerOpen") && this._entityPickerOpen) && this.updateComplete.then(() => this._positionEntityMenu()), e.has("_sourceSettingsSourceId") && this._sourceSettingsSourceId && this.updateComplete.then(() => this._positionSourceSettingsPopover());
  }
  _isEventInsideAttributeOverlay(e) {
    let t = e.composedPath(), r = this.renderRoot?.querySelector(".entity-menu[open], .entity-select-menu[open]");
    if (r && this._pathContainsElement(t, r)) return !0;
    let n = this.renderRoot?.querySelector(".target-picker, .entity-trigger");
    if (n && this._pathContainsElement(t, n) || Array.from(this.renderRoot?.querySelectorAll(".target-chip") ?? []).some((a) => this._pathContainsElement(t, a))) return !0;
    let s = this.renderRoot?.querySelector("[data-source-settings-popover]");
    if (s && this._pathContainsElement(t, s)) return !0;
    if (this._sourceSettingsSourceId) {
      let a = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((o) => o.dataset.sourceId === this._sourceSettingsSourceId);
      if (a && this._pathContainsElement(t, a)) return !0;
    }
    for (let a of t) {
      if (a === this) break;
      if (!(a instanceof HTMLElement)) continue;
      let o = a.localName;
      if (o === "ha-generic-picker" || o === "ha-target-picker" || o === "ha-combo-box" || o === "ha-picker-combo-box" || o === "wa-popover" || o === "vaadin-combo-box-overlay" || o === "mwc-menu-surface" || o === "md-menu") return !0;
    }
    return !1;
  }
  _pathContainsElement(e, t) {
    return e.some((r) => r instanceof Node && t.contains(r));
  }
  _positionEntityMenu() {
    let e = this.renderRoot?.querySelector(".target-picker, .entity-trigger"), t = this.renderRoot?.querySelector(".entity-menu[open], .entity-select-menu[open]");
    if (!e || !t) return;
    t.style.top = "0", t.style.left = "0", t.style.right = "", t.style.width = "", t.style.maxHeight = "";
    let r = t.getBoundingClientRect(), n = e.getBoundingClientRect(), s = this.getBoundingClientRect(), a = s.left + 8, o = s.right - 8, l = o - a, c = Math.min(420, l);
    t.style.width = `${c}px`;
    let d;
    window.matchMedia("(hover: hover) and (pointer: fine)").matches ? (d = n.left, d = Math.min(d, o - c), d = Math.max(d, a)) : (d = a, t.style.width = `${l}px`);
    let h = window.visualViewport, p = h?.offsetTop ?? 0, u = p + (h?.height ?? window.innerHeight) - 8 - n.bottom - 6, m = n.top - p - 8 - 6, _ = t.classList.contains("entity-select-menu") ? 360 : 420, x = u < Math.min(t.scrollHeight || t.offsetHeight || _, _) && m > u, $ = Math.min(Math.max(x ? m : u, 120), _), A = x ? Math.max(p + 8, n.top - 6 - $) : n.bottom + 6;
    t.style.maxHeight = `${$}px`, t.style.top = `${A - r.top}px`, t.style.left = `${d - r.left}px`, t.style.right = "";
  }
  _positionSourceSettingsPopover() {
    let e = this._sourceSettingsSourceId;
    if (!e) return;
    let t = this.renderRoot?.querySelector("[data-source-settings-popover]"), r = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((m) => m.dataset.sourceId === e);
    if (!t || !r) return;
    t.style.top = "0", t.style.left = "0", t.style.right = "";
    let n = t.getBoundingClientRect(), s = r.getBoundingClientRect(), a = this.getBoundingClientRect(), o = Math.min(280, Math.max(220, a.width - 16));
    t.style.width = `${o}px`;
    let l = a.left + 8, c = a.right - 8, d = Math.max(l, Math.min(s.left, c - o)), h = s.bottom + 6, p = s.top - t.offsetHeight - 6, u = h + t.offsetHeight <= window.innerHeight - 8 ? h : Math.max(8, p);
    t.style.left = `${d - n.left}px`, t.style.top = `${u - n.top}px`;
  }
  _browserHistoryEntry(e = window.history.state) {
    let t = typeof e == "object" && e ? e[Zr] : void 0;
    if (typeof t != "object" || !t) return;
    let r = t;
    if (r.instanceId === this._browserHistoryInstanceId && (r.layer === "target-picker" || r.layer === "attribute-picker")) return {
      instanceId: r.instanceId,
      layer: r.layer
    };
  }
  _browserHistoryState(e) {
    return {
      ...typeof window.history.state == "object" && window.history.state !== null ? window.history.state : {},
      [Zr]: {
        instanceId: this._browserHistoryInstanceId,
        layer: e
      }
    };
  }
  _pushBrowserHistoryLayer(e) {
    this.browserHistory && (this._syncingBrowserHistory || this._browserHistoryEntry()?.layer !== e && (Tt() || window.history.pushState(this._browserHistoryState(e), "", window.location.href)));
  }
  _replaceBrowserHistoryLayer(e) {
    this.browserHistory && (this._syncingBrowserHistory || Tt() || window.history.replaceState(this._browserHistoryState(e), "", window.location.href));
  }
  _closeBrowserHistoryLayer(e, t) {
    this.browserHistory && !this._syncingBrowserHistory && this._browserHistoryEntry()?.layer === e ? window.history.back() : t();
  }
  _pickerEntities() {
    return this.hass ? this._customEntityIds.filter((e) => typeof e == "string" && e !== "").filter((e, t, r) => r.indexOf(e) === t).map((e) => this.hass?.states[e]).filter((e) => e !== void 0) : [];
  }
  _onEntitySelected(e) {
    this._selectingEntityForAttributeMenu = !0, new Set(this._pickerEntities().map((t) => t.entity_id)).has(e) || (this._customEntityIds = [...this._customEntityIds, e]), this._selectedEntityId = e, this._entitySearch = "", this._path = [], this._attributeSearch = "", this._entityPickerOpen = !1, this._attributeMenuOpen = !0, this._browserHistoryEntry()?.layer === "target-picker" ? this._replaceBrowserHistoryLayer("attribute-picker") : this._pushBrowserHistoryLayer("attribute-picker"), queueMicrotask(() => {
      this._selectingEntityForAttributeMenu = !1;
    });
  }
  _closeAttributeMenu() {
    this._closeBrowserHistoryLayer("attribute-picker", () => this._closePickerOverlay());
  }
  _closePickerOverlay() {
    this._attributeMenuOpen = !1, this._entityPickerOpen = !1, this._entitySearch = "", this._attributeSearch = "", this._sourceSettingsSourceId = void 0, !this._targetPickerReady && this._selectedSources.length > 0 && (this._confirm(), this._selectedSources = []);
  }
  _addSource(e) {
    this._selectedSources.some((t) => t.id === e.id) || (this._selectedSources = [...this._selectedSources, e]);
  }
  _removeSource(e) {
    this._selectedSources = this._selectedSources.filter((t) => t.id !== e), this._sourceSettingsSourceId === e && (this._sourceSettingsSourceId = void 0);
  }
  _sourceSettingsSource() {
    return this._selectedSources.find((e) => e.id === this._sourceSettingsSourceId);
  }
  _openSourceSettings(e) {
    (e.kind === "entity_attribute" || e.kind === "entity_state") && (this._sourceSettingsSourceId = e.id);
  }
  _updateSourceSettings(e) {
    let t = this._sourceSettingsSourceId;
    t && (this._selectedSources = this._selectedSources.map((r) => r.id === t ? {
      ...r,
      ...e
    } : r));
  }
  _confirm() {
    let e = this.hass ? [...us(this.hass, this._selectedTargets), ...this._selectedSources] : [...this._selectedSources], t = /* @__PURE__ */ new Set(), r = e.filter((n) => !t.has(n.id) && (t.add(n.id), !0));
    this.dispatchEvent(new CustomEvent("sources-confirmed", {
      detail: { sources: r },
      bubbles: !0,
      composed: !0
    })), this._selectedTargets = {}, this._selectedSources = [], this._selectedEntityId = void 0, this._path = [], this._entitySearch = "", this._attributeSearch = "";
  }
  render() {
    return !this._componentsReady || !this._targetPickerLoadComplete ? g`` : g`
      ${ms({
      hass: this.hass,
      menuOpen: this._attributeMenuOpen,
      entityPickerOpen: this._entityPickerOpen,
      selectedEntityId: this._selectedEntityId,
      entitySearch: this._entitySearch,
      path: this._path,
      selectedSources: this._selectedSources,
      targetSelection: this._selectedTargets,
      targetPickerReady: this._targetPickerReady,
      targetEntityIds: this.hass ? tt(this.hass, this._selectedTargets) : [],
      explicitTargetEntityIds: B(this._selectedTargets),
      draggingSourceId: void 0,
      resolved: void 0,
      loading: !1,
      attributeSearch: this._attributeSearch,
      getItems: this._getItems,
      getAdditionalItems: this._getAdditionalItems,
      onEntityPickerOpened: () => {
        (!this._entityPickerOpen || this._attributeMenuOpen) && (this._entityPickerOpen = !0, this._attributeMenuOpen = !1, this._pushBrowserHistoryLayer("target-picker"), this._targetPickerReady || Mt().then((e) => {
          this._targetPickerReady = e && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
        }));
      },
      onEntityPickerClosed: () => {
        this._pendingAttributeEntityId ? (this._entityPickerOpen = !1, this._schedulePendingAttributeMenu()) : this._selectingEntityForAttributeMenu ? this._entityPickerOpen = !1 : this._closeBrowserHistoryLayer("target-picker", () => {
          this._entityPickerOpen = !1;
        });
      },
      onEntitySelected: (e) => this._onEntitySelected(e),
      onTargetSelectionChanged: (e) => this._onTargetSelectionChanged(e),
      onEntityStateAdded: this._targetPickerReady ? (e) => this._setExplicitTargetEntity(e, !0, !1) : void 0,
      onEntityStateRemoved: this._targetPickerReady ? (e) => this._setExplicitTargetEntity(e, !1, !1) : void 0,
      onEntitySearchChanged: (e) => {
        this._entitySearch = e;
      },
      onAttributeSearchChanged: (e) => {
        this._attributeSearch = e;
      },
      onSourceAdded: (e) => this._addSource(e),
      onSourceRemoved: (e) => this._removeSource(e),
      onSourceDragStart: () => {
      },
      onSourceDragOver: () => {
      },
      onSourceDragEnd: () => {
      },
      onSourceDrop: () => {
      },
      sourceSettingsSourceId: this._sourceSettingsSourceId,
      sourceSettingsUnit: this._sourceSettingsSource()?.unit,
      sourceSettingsGroup: Yc(this._sourceSettingsSource()),
      sourceSettingsNumeric: this._sourceSettingsSource()?.valueType === "number",
      sourceSettingsDecimals: this._sourceSettingsSource()?.decimals,
      onSourceSettingsDecimalsChanged: (e) => this._updateSourceSettings({ decimals: vi(e) }),
      onSourceSettingsOpen: (e) => this._openSourceSettings(e),
      onSourceSettingsClose: () => {
        this._sourceSettingsSourceId = void 0;
      },
      onSourceSettingsUnitChanged: (e) => {
        let t = e.trim();
        this._updateSourceSettings({ unit: t || void 0 });
      },
      onSourceSettingsGroupChanged: (e) => {
        let t = e.trim();
        this._updateSourceSettings({
          group: t || void 0,
          scaleGroup: void 0
        });
      },
      onBreadcrumbClick: (e) => {
        this._path = e;
      },
      onCloseMenu: () => this._closeAttributeMenu(),
      hideEmptyPickerState: this._pickerEntities().length === 0
    })}
      ${this._targetPickerReady && (!Ml(this._selectedTargets) || this._selectedSources.length > 0) ? g`<button class="target-picker-done" @click=${() => this._confirm()}>${M(this.hass, "done")}</button>` : g``}
    `;
  }
  _onTargetSelectionChanged(e) {
    let t = new Set(B(this._selectedTargets)), r = R(e), n = B(r).filter((o) => !t.has(o)), s = n.length === 1 && !ds(this._selectedTargets, r) ? n[0] : void 0, a = s ? R({
      ...r,
      entity_id: B(r).filter((o) => o !== s)
    }) : r;
    this._selectedTargets = a, s && (this._pendingAttributeEntityId = s, this._schedulePendingAttributeMenu());
  }
  _openPendingAttributeMenu() {
    let e = this._pendingAttributeEntityId;
    return e ? (this._pendingAttributeEntityId = void 0, this._entityPickerOpen = !1, this._onEntitySelected(e), !0) : !1;
  }
  _schedulePendingAttributeMenu() {
    this._pendingAttributeEntityId && (this._pendingAttributeOpenTimer !== void 0 && clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = setTimeout(() => {
      this._pendingAttributeOpenTimer = void 0, this._openPendingAttributeMenu();
    }, Xc));
  }
  _setExplicitTargetEntity(e, t, r = !0) {
    let n = B(this._selectedTargets), s = t ? [.../* @__PURE__ */ new Set([...n, e])] : n.filter((a) => a !== e);
    this._selectedTargets = R({
      ...this._selectedTargets,
      entity_id: s
    }), r && t && (this._pendingAttributeEntityId = e, this._schedulePendingAttributeMenu());
  }
}, Fe.styles = [as, ke`
      :host {
        display: block;
      }
    `], Fe);
v([k({ attribute: !1 })], D.prototype, "hass", void 0), v([k({ attribute: !1 })], D.prototype, "initialSources", void 0), v([k({
  type: Boolean,
  attribute: "browser-history"
})], D.prototype, "browserHistory", void 0), v([S()], D.prototype, "_selectedSources", void 0), v([S()], D.prototype, "_selectedTargets", void 0), v([S()], D.prototype, "_attributeMenuOpen", void 0), v([S()], D.prototype, "_entityPickerOpen", void 0), v([S()], D.prototype, "_selectedEntityId", void 0), v([S()], D.prototype, "_entitySearch", void 0), v([S()], D.prototype, "_path", void 0), v([S()], D.prototype, "_attributeSearch", void 0), v([S()], D.prototype, "_componentsReady", void 0), v([S()], D.prototype, "_targetPickerReady", void 0), v([S()], D.prototype, "_targetPickerLoadComplete", void 0), v([S()], D.prototype, "_customEntityIds", void 0), v([S()], D.prototype, "_sourceSettingsSourceId", void 0), customElements.get("abh-series-picker") || customElements.define("abh-series-picker", D);
function Zc(i = "ha-better-history") {
  customElements.get(i) || customElements.define(i, w);
}
const Jr = ["top_tab", "tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], Jc = [1, 2, 3, "full"], Qc = [1, 2, 3];
class ed extends Error {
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
const td = ["top_tab", "tab_page", "global_page", "general_config", "thermostat_config"], id = ["tab_page", "global_page", "global_widget", "general_config", "thermostat_config", "thermostat_widget"], si = ["first", "last", "before", "after", "replace", "remove"], rd = ["order", "priority", "position", "weight"];
function ce(i) {
  return typeof i == "object" && i !== null && !Array.isArray(i);
}
function de(i) {
  return typeof i == "string" && i.trim() !== "";
}
function Z(i) {
  return typeof i == "string" ? JSON.stringify(i) : String(i);
}
function nd(i, e, t) {
  if (!ce(i))
    return t.push({ path: e, message: "The placement must be an object with one form: first, last, before, after, replace or remove" }), !1;
  const r = Object.keys(i), n = r.filter((l) => !si.includes(l));
  for (const l of n)
    t.push({ path: `${e}.${l}`, message: `Unknown placement form '${l}', expected one of ${si.join(", ")}. A numeric order is not supported` });
  const s = r.filter((l) => si.includes(l));
  if (s.length !== 1)
    return t.push({ path: e, message: `A placement has exactly one form, found ${s.length === 0 ? "none" : s.join(" and ")}` }), !1;
  const a = s[0], o = i[a];
  return (a === "first" || a === "last") && o !== !0 ? (t.push({ path: `${e}.${a}`, message: `The value of '${a}' must be true, got ${Z(o)}` }), !1) : a !== "first" && a !== "last" && !de(o) ? (t.push({ path: `${e}.${a}`, message: `The value of '${a}' must be the identifier of a contribution, got ${Z(o)}` }), !1) : n.length === 0;
}
function Qr(i, e, t, r) {
  e in i && !de(i[e]) && r.push({ path: `${t}.${e}`, message: `'${e}' must be a non-empty string, got ${Z(i[e])}` });
}
function ai(i, e, t, r, n) {
  de(i[e]) || r.push({ path: `${t}.${e}`, message: `'${e}' is required: ${n}` });
}
const Pt = ["general_config", "thermostat_config"];
function sd(i, e, t, r) {
  Pt.includes(i) ? e !== "component" && e !== "dashboard" && r.push({ path: t, message: `'save_actions' must be "component" or "dashboard", got ${Z(e)}` }) : r.push({ path: t, message: `'save_actions' is only accepted by the contributions of ${Pt.join(" and ")}` });
}
function en(i, e, t, r, n) {
  Pt.includes(i) ? n !== void 0 && r.push({ path: `${t}.${e}`, message: n }) : r.push({ path: `${t}.${e}`, message: `'${e}' is only accepted by the contributions of ${Pt.join(" and ")}` });
}
const tn = ["global_widget", "thermostat_widget"], rn = ["columns", "rows"];
function ad(i, e, t, r) {
  if (!tn.includes(i)) {
    r.push({ path: t, message: `'size' is only accepted by the contributions of ${tn.join(" and ")}` });
    return;
  }
  if (!ce(e)) {
    r.push({ path: t, message: `'size' must be an object with 'columns' and 'rows', got ${Z(e)}` });
    return;
  }
  for (const n of Object.keys(e).filter((s) => !rn.includes(s)))
    r.push({ path: `${t}.${n}`, message: `Unknown key '${n}' of 'size', expected ${rn.join(" or ")}` });
  "columns" in e && !Jc.includes(e.columns) && r.push({ path: `${t}.columns`, message: `'columns' must be 1, 2, 3 or "full", got ${Z(e.columns)}` }), "rows" in e && !Qc.includes(e.rows) && r.push({ path: `${t}.rows`, message: `'rows' must be 1, 2 or 3, got ${Z(e.rows)}` });
}
function od(i, e, t, r, n) {
  if (!ce(t)) {
    n.push({ path: r, message: "A contribution must be an object" });
    return;
  }
  const s = `${i}.`, a = t.id;
  de(a) ? (!a.startsWith(s) || a.length === s.length) && n.push({ path: `${r}.id`, message: `The identifier ${Z(a)} must start with the identifier of the plugin and a dot, followed by a name (${s}<name>)` }) : n.push({ path: `${r}.id`, message: "'id' is required and must be a non-empty string" });
  for (const l of rd)
    l in t && n.push({ path: `${r}.${l}`, message: "A numeric order is not supported, declare the position with 'placement'" });
  let o = !1;
  return "placement" in t && (nd(t.placement, `${r}.placement`, n), o = ce(t.placement) && "remove" in t.placement), "on_missing" in t && t.on_missing !== "last" && t.on_missing !== "skip" && n.push({ path: `${r}.on_missing`, message: `'on_missing' must be "last" or "skip", got ${Z(t.on_missing)}` }), "visible" in t && typeof t.visible != "function" && n.push({ path: `${r}.visible`, message: "'visible' must be a function" }), o || (td.includes(e) && ai(t, "title", r, n, "the key of the title in the translation catalog of the plugin"), id.includes(e) && ai(t, "component", r, n, "the tag name of the custom element"), e === "tab_page" && ai(t, "tab", r, n, "the identifier of the top tab where the entry is shown"), e === "top_tab" && "zone" in t && t.zone !== "start" && t.zone !== "end" && n.push({ path: `${r}.zone`, message: `'zone' must be "start" or "end", got ${Z(t.zone)}` }), "save_actions" in t && sd(e, t.save_actions, `${r}.save_actions`, n), "status" in t && en(e, "status", r, n, typeof t.status == "function" ? void 0 : "'status' must be a function"), "feature" in t && en(e, "feature", r, n, de(t.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in t && ad(e, t.size, `${r}.size`, n), Qr(t, "icon", r, n), Qr(t, "group", r, n)), de(a) ? a : void 0;
}
function ld(i) {
  const e = [];
  if (!ce(i))
    return [{ path: "definition", message: "The definition must be an object with an 'id' and 'contributions'" }];
  const t = i.id;
  de(t) || e.push({ path: "id", message: "'id' is required and must be a non-empty string" });
  const r = i.translations;
  (!ce(r) || !ce(r.english)) && e.push({ path: "translations", message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog" });
  const n = i.contributions;
  if (!ce(n))
    return e.push({ path: "contributions", message: "'contributions' is required and must be an object with the contributions by hook" }), e;
  for (const [s, a] of Object.entries(n)) {
    if (!Jr.includes(s)) {
      e.push({ path: `contributions.${s}`, message: `Unknown hook '${s}', expected one of ${Jr.join(", ")}` });
      continue;
    }
    if (!Array.isArray(a)) {
      e.push({ path: `contributions.${s}`, message: "The contributions of a hook must be a list" });
      continue;
    }
    const o = /* @__PURE__ */ new Map();
    a.forEach((l, c) => {
      const d = `contributions.${s}[${c}]`, h = od(de(t) ? t : "", s, l, d, e);
      if (h !== void 0) {
        const p = o.get(h);
        p !== void 0 ? e.push({ path: `${d}.id`, message: `The identifier ${Z(h)} is already used by contributions.${s}[${p}]` }) : o.set(h, c);
      }
    });
  }
  return e;
}
function cd(i) {
  const e = ld(i);
  if (e.length > 0)
    throw new ed(e);
}
class dd extends Error {
  constructor() {
    super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
  }
}
const ud = "VThermUiPluginRegistry";
function hd() {
  const i = globalThis[ud];
  if (i === void 0)
    throw new dd();
  return i;
}
function pd(i) {
  cd(i), hd().register(i);
}
function xi(i) {
  return i.trim().toLowerCase().replace(/_/g, "-");
}
function nn(i) {
  const e = xi(i), t = e.split("-")[0] ?? e;
  return [...new Set([e, t, "en"].filter((r) => r !== ""))];
}
function gd(i) {
  return typeof i == "function";
}
function md(i) {
  const e = Object.keys(i), t = i.default, r = Object.prototype.toString.call(i) === "[object Module]" && "default" in i, n = e.length === 1 && e[0] === "default" && typeof t == "object" && t !== null && typeof t.other != "string";
  return r || n ? t : i;
}
function fd(i, e, t) {
  const r = new Intl.PluralRules(e).select(t);
  return i[r] ?? i.other;
}
function _d(i, e = {}) {
  const t = /* @__PURE__ */ new Map([["en", i]]), r = /* @__PURE__ */ new Map();
  for (const [c, d] of Object.entries(e))
    gd(d) ? r.set(xi(c), d) : t.set(xi(c), d);
  const n = [], s = /* @__PURE__ */ new Set();
  let a = "en";
  const o = (c) => {
    const d = `${c.code}|${c.language}|${c.key}|${c.detail ?? ""}`;
    s.has(d) || (s.add(d), n.push(c));
  }, l = (c, d, h = {}) => {
    const p = nn(c);
    for (const u of p) {
      const m = t.get(u)?.[d];
      if (m === void 0)
        continue;
      u === "en" && p.some((x) => x !== "en" && t.has(x)) && o({ code: "fallback", language: c, key: d });
      let _;
      if (typeof m == "string")
        _ = m;
      else {
        const x = h.count;
        typeof x != "number" && o({ code: "missing_param", language: c, key: d, detail: "count" }), _ = fd(m, u, typeof x == "number" ? x : Number.NaN);
      }
      return _.replace(/\{(\w+)\}/g, (x, $) => {
        const A = h[$];
        return A === void 0 ? (o({ code: "missing_param", language: c, key: d, detail: $ }), x) : String(A);
      });
    }
    return o({ code: "missing_key", language: c, key: d }), d;
  };
  return {
    english: i,
    catalogs: e,
    t: (c, d) => l(a, c, d),
    get language() {
      return a;
    },
    async setLanguage(c) {
      a = c, await Promise.all(nn(c).filter((d) => r.has(d) && !t.has(d)).map(async (d) => {
        try {
          const h = await r.get(d)();
          t.set(d, md(h));
        } catch (h) {
          r.delete(d), o({ code: "load_failed", language: d, key: "", detail: h instanceof Error ? h.message : String(h) });
        }
      }));
    },
    resolve: l,
    get warnings() {
      return n;
    }
  };
}
const yd = "versatile_thermostat", sn = Object.freeze({ deviceId: void 0, entities: Object.freeze([]), climate: void 0, byKey: Object.freeze({}) });
function vd(i, e) {
  const t = i.devices, r = i.entities;
  if (t === void 0 || r === void 0 || typeof e != "string" || e === "")
    return sn;
  const n = Object.values(t).find((l) => (l.identifiers ?? []).some((c) => c[0] === yd && c[1] === e));
  if (n === void 0)
    return sn;
  const s = [], a = {};
  let o;
  for (const l of Object.values(r)) {
    if (l.device_id !== n.id)
      continue;
    const c = l.entity_id.slice(0, Math.max(0, l.entity_id.indexOf("."))), d = typeof l.translation_key == "string" && l.translation_key !== "" ? l.translation_key : void 0;
    s.push({ entityId: l.entity_id, domain: c, translationKey: d, platform: l.platform }), d !== void 0 && !(d in a) && (a[d] = l.entity_id), c === "climate" && o === void 0 && (o = l.entity_id);
  }
  return { deviceId: n.id, entities: s, climate: o, byKey: a };
}
const bd = ["sensor", "binary_sensor"];
function an(i) {
  const e = i.domains ?? [], t = i.device_classes ?? [];
  if (t.length === 0)
    return e.length === 0 ? void 0 : [{ domain: [...e] }];
  const r = i.device_class_domains ?? bd, n = e.length === 0 ? [...r] : e.filter((a) => r.includes(a)), s = e.filter((a) => !r.includes(a));
  return [
    ...n.length === 0 ? [] : [{ domain: n, device_class: [...t] }],
    ...s.length === 0 ? [] : [{ domain: s }]
  ];
}
function Ze(i, e) {
  return e === void 0 ? {} : { [i]: e };
}
function mt(i) {
  switch (i.type) {
    case "boolean":
      return { boolean: {} };
    case "number":
    case "integer":
      return {
        number: {
          ...Ze("min", i.min),
          ...Ze("max", i.max),
          step: i.step ?? (i.type === "integer" ? 1 : "any"),
          mode: "box",
          ...Ze("unit_of_measurement", i.unit)
        }
      };
    case "text":
      return { text: i.multiline === !0 ? { multiline: !0 } : {} };
    case "text_list":
      return { text: { multiple: !0 } };
    case "entity":
      return { entity: { ...Ze("filter", an(i)) } };
    case "entity_list":
      return { entity: { multiple: !0, reorder: i.reorder ?? !0, ...Ze("filter", an(i)) } };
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
const xs = [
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
], wd = /* @__PURE__ */ new Set(["ha-progress-button", "ha-list-base", "ha-list-item-button"]), Ss = () => xs.filter((i) => !wd.has(i)), on = ["ha-spinner", "ha-circular-progress"], xd = ["home-assistant", "home-assistant-main", "partial-panel-resolver"];
let ln;
function oi(i = customElements) {
  const e = [...xs, ...on], t = Object.fromEntries(e.map((r) => [r, i.get(r) !== void 0]));
  return { loaded: t["ha-selector"], defined: t, spinner: on.find((r) => t[r]) };
}
const Sd = (i) => Ss().every((e) => i.defined[e]) && i.spinner !== void 0, cn = (i) => new Promise((e) => setTimeout(e, i));
async function $d(i) {
  try {
    const e = document.createElement("partial-panel-resolver");
    if (typeof e.getRoutes != "function")
      return;
    await e.getRoutes([{ component_name: "config", url_path: "a" }]).routes?.a?.load?.(), await i.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
  } catch {
  }
}
async function kd(i, e) {
  const t = oi(i);
  if (Sd(t) || !xd.some((s) => i.get(s) !== void 0))
    return t;
  const r = Ss().filter((s) => !t.defined[s]), n = Promise.all(r.map((s) => i.whenDefined(s)));
  return await Promise.race([n, cn(e)]), oi(i).loaded || (await $d(i), await Promise.race([i.whenDefined("ha-selector"), cn(e / 2)])), oi(i);
}
function Md(i = {}) {
  return ln ??= kd(i.registry ?? customElements, i.timeout ?? 1e4), ln;
}
const Td = "vtherm_smartpi", Ed = "smartpi", Pd = /* @__PURE__ */ new Set(["inactive", "unknown", "unavailable"]);
function Ad(i) {
  return i?.proportional_function === Ed;
}
function j(i) {
  return typeof i == "object" && i !== null && !Array.isArray(i) ? i : void 0;
}
function z(i) {
  return typeof i == "number" && Number.isFinite(i) ? i : void 0;
}
function q(i) {
  return typeof i == "string" && i !== "" ? i : void 0;
}
function $s(i, e) {
  const t = vd(i, e), r = t.entities.find((s) => s.domain === "sensor" && s.platform === Td)?.entityId;
  if (r !== void 0)
    return { climate: t.climate, sensor: r };
  const n = j(i.states[t.climate ?? ""]?.attributes.specific_states);
  return { climate: t.climate, sensor: q(n?.regulation_diagnostics) };
}
function li(i, e, t) {
  return Ad(t) && $s(i, e).sensor !== void 0;
}
function Id(i) {
  if (i === void 0 || Pd.has(i.state))
    return;
  const e = j(i.attributes.live);
  if (e === void 0)
    return;
  const t = j(e.summary), r = j(e.learning), n = j(e.power), s = j(e.temperature), a = j(e.calibration);
  return {
    step: q(t?.step),
    progress: z(t?.step_progress_percent),
    activity: q(t?.activity),
    waitingFor: q(t?.waiting_for),
    stage: q(r?.stage),
    pulsesDone: z(j(r?.start)?.pulses_done),
    powerPercent: z(n?.applied_percent),
    indoor: z(s?.indoor),
    setpoint: z(s?.setpoint),
    calibrationState: q(a?.state),
    calibrationAutomatic: typeof a?.automatic == "boolean" ? a.automatic : void 0
  };
}
const Cd = 24, Si = 60, Dd = "bootstrap";
function dn(i) {
  return i === void 0 ? void 0 : i * Si;
}
function Rd(i) {
  const e = i?.interruptions, t = Array.isArray(e) ? e.flatMap((r) => {
    const n = j(r), s = q(n?.reason);
    return s === void 0 ? [] : [{ reason: s, at: q(n?.at) }];
  }) : void 0;
  return {
    result: q(i?.result),
    responseConfirmed: typeof i?.response_confirmed == "boolean" ? i.response_confirmed : void 0,
    responsesRead: z(i?.responses_read),
    heatingRateReading: q(i?.heating_rate_reading),
    pulsesDone: z(i?.pulses_done),
    interruptions: t,
    automaticStatus: q(i?.automatic_status),
    lastTime: q(i?.last_time)
  };
}
function Od(i) {
  const e = j(i?.attributes.live);
  if (e === void 0)
    return;
  const t = j(e.model), r = j(e.learning), n = t?.tau_reliable === !0, s = z(t?.tau_min), a = q(r?.stage) === Dd;
  return {
    a: dn(z(t?.a)),
    b: dn(z(t?.b)),
    tauHours: n && s !== void 0 ? s / 60 : void 0,
    tauReliable: n,
    deadTimeSeconds: z(t?.dead_time_s),
    responseSeconds: z(t?.response_time_constant_s),
    blockReason: q(r?.block_reason),
    countA: z(r?.[a ? "emea_samples_a" : "accepted_updates_a"]),
    countB: z(r?.[a ? "emea_samples_b" : "accepted_updates_b"]),
    targetA: z(r?.[a ? "bootstrap_target_a" : "history_target"]),
    targetB: z(r?.[a ? "bootstrap_target_b" : "history_target"]),
    calibration: Rd(j(e.calibration))
  };
}
function ci(i) {
  return {
    hours: Cd,
    showDatePicker: !1,
    showEntityPicker: !1,
    showImportButton: !1,
    showExportButton: !1,
    showTimeRangeSelector: !1,
    showLineModeButtons: !1,
    showLegend: !0,
    showTooltip: !0,
    showScale: !0,
    showGrid: !0,
    series: i
  };
}
function fe(i, e, t, r, n = {}) {
  return { entity: i, attribute: ["history", ...e.split("/")], label: t, group: r, forced: !0, ...n };
}
function Ld(i, e) {
  return {
    model: ci([
      fe(i, "model/a", e.a, "coefficients", { unit: "°C/h", multiplier: Si }),
      fe(i, "model/b", e.b, "coefficients", { unit: "h⁻¹", multiplier: Si }),
      fe(i, "learning/stage", e.stage, "coefficients"),
      fe(i, "learning/block_reason", e.block, "coefficients")
    ]),
    gains: ci([
      fe(i, "control/kp", e.kp, "gains", { unit: "1/°C" }),
      fe(i, "control/ki", e.ki, "gains", { unit: "1/(°C·min)" })
    ]),
    integral: ci([fe(i, "temperature/integral_error", e.integral, "integral", { unit: "°C·min" })])
  };
}
const C = "—";
function Xi(i) {
  return i.config?.unit_system?.temperature ?? "°C";
}
function ks(i) {
  return i.locale?.language ?? i.language;
}
function X(i, e, t, r = !1) {
  if (i === void 0 || !Number.isFinite(i))
    return C;
  const n = { minimumFractionDigits: t, maximumFractionDigits: t };
  r && (n.signDisplay = "exceptZero");
  try {
    return new Intl.NumberFormat(ks(e), n).format(i);
  } catch {
    return i.toFixed(t);
  }
}
function Ms(i, e) {
  const t = X(i, e, 0);
  return t === C ? t : `${t} %`;
}
function un(i, e, t, r = !1) {
  const n = X(i, e, t, r);
  return n === C ? n : `${n} ${Xi(e)}`;
}
function zd(i, e) {
  const t = X(i === void 0 ? void 0 : Math.abs(i), e, 2);
  return t === C ? t : `±${t} ${Xi(e)}`;
}
function Hd(i, e) {
  return i === void 0 || e === void 0 ? void 0 : i - e;
}
function hn(i, e) {
  if (i === void 0)
    return C;
  const t = new Date(i);
  if (Number.isNaN(t.getTime()))
    return i;
  try {
    return new Intl.DateTimeFormat(ks(e), { dateStyle: "medium", timeStyle: "short" }).format(t);
  } catch {
    return i;
  }
}
const Nd = {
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
  "wait.water_waiting.title": "Waiting for the first water sample",
  "wait.water_waiting.hint": "The water temperature is sampled once the emitter has been on for 5 minutes in a row.",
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
  // Analysis page
  "menu.group": "SmartPI",
  "analysis.title": "Regulation",
  "analysis.heading": "SmartPI regulation",
  "analysis.model.title": "Room model",
  "analysis.model.a": "A – heating rate at full power",
  "analysis.model.b": "B – heat loss coefficient",
  "analysis.model.tau": "Time constant of the room",
  "analysis.model.tau_unreliable": "not reliable yet",
  "analysis.model.dead_time": "Dead time",
  "analysis.model.response": "Response time constant",
  "analysis.model.note": "A tells how fast the heating warms the room at full power, B how fast the room loses heat. The dead time is the delay before the temperature starts to rise, the response time constant the rest of the emitter lag.",
  "analysis.learning.title": "Learning",
  "analysis.learning.state": "State",
  "analysis.learning.active": "Active",
  "analysis.learning.step": "Step",
  "analysis.learning.count_a": "Measurements of A",
  "analysis.learning.count_b": "Measurements of B",
  "analysis.charts.model": "A and B over 24 hours",
  "analysis.charts.model_note": "The bands show the learning stage and, when it is suspended, its cause.",
  "analysis.charts.regulation": "Regulation over 24 hours",
  "analysis.charts.gains_note": "Kp and Ki turn the deviation from the setpoint and its accumulation into heating power; SmartPI adapts them to the room.",
  "analysis.charts.integral_note": "The integral accumulates the deviation from the setpoint over time (°C·min): it corrects what the model does not explain.",
  "analysis.series.a": "A",
  "analysis.series.b": "B",
  "analysis.series.stage": "Learning stage",
  "analysis.series.block": "Learning suspended by",
  "analysis.series.kp": "Kp",
  "analysis.series.ki": "Ki",
  "analysis.series.integral": "Integral",
  "unit.minutes": "{n} min",
  "unit.hours": "{n} h",
  // Calibration: indicator of the status widget and block of the regulation page
  "common.yes": "Yes",
  "common.no": "No",
  "calibration.indicator.automatic": "Automatic calibration",
  "calibration.indicator.requested": "Calibration requested",
  "calibration.indicator.unknown": "Calibration",
  "calibration.step.waiting": "waiting between two pulses",
  "calibration.step.rest": "resting before a pulse",
  "calibration.step.full_power": "full power pulse",
  "calibration.step.stop": "heating stopped",
  "analysis.calibration.title": "Calibration",
  "analysis.calibration.result": "Last result",
  "analysis.calibration.confirmed": "Response confirmed (dead time and emitter lag)",
  "analysis.calibration.responses": "Responses read",
  "analysis.calibration.rate": "Heating rate readings",
  "analysis.calibration.pulses": "Pulses done",
  "analysis.calibration.interruptions": "Interrupted pulses",
  "analysis.calibration.no_interruptions": "none",
  "analysis.calibration.automatic": "Automatic calibration",
  "analysis.calibration.last": "Last calibration",
  "analysis.calibration.note": "A calibration measures first how the heating responds (dead time and emitter lag); the heating rate comes second.",
  "calibration.result.in_progress": "In progress",
  "calibration.result.confirmed": "Response confirmed",
  "calibration.result.readings_agree": "Readings agreed",
  "calibration.result.pulses_done": "Three pulses done, response not confirmed",
  "calibration.result.time_limit": "Time limit reached",
  "calibration.result.cancelled": "Cancelled",
  "calibration.rate.agree": "Readings agree",
  "calibration.rate.disagree": "Readings disagree",
  "calibration.rate.not_read": "Not read",
  "calibration.interruption.setpoint_change": "Setpoint change",
  "calibration.interruption.stopped": "Thermostat stopped",
  "calibration.interruption.mode_change": "Mode change",
  "calibration.interruption.learning_paused": "Learning paused",
  "calibration.interruption.heating_unavailable": "Heating unavailable",
  "calibration.interruption.disturbance": "Disturbance",
  "calibration.interruption.water_missing": "Water temperature missing",
  "calibration.interruption.water_waiting": "Waiting for a water sample",
  "calibration.auto.not_needed": "Not needed",
  "calibration.auto.waiting_update": "Waiting: 3 days after the update",
  "calibration.auto.waiting_night": "Waiting for a quiet night",
  "calibration.auto.waiting_night_unconfirmed": "Waiting for a quiet night (response not confirmed)",
  "calibration.auto.in_progress": "In progress",
  "calibration.auto.attempts_used": "Attempts used",
  "calibration.auto.position_unknown": "Home location unknown",
  // Settings sections of the dashboard (thermostat and defaults)
  "section.title": "SmartPI settings",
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
}, Fd = {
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
  "wait.water_waiting.title": "En attente du premier relevé d'eau",
  "wait.water_waiting.hint": "La température de l'eau est relevée une fois l'émetteur en marche depuis 5 minutes d'affilée.",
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
  // Analysis page
  "menu.group": "SmartPI",
  "analysis.title": "Régulation",
  "analysis.heading": "Régulation SmartPI",
  "analysis.model.title": "Modèle de la pièce",
  "analysis.model.a": "A – vitesse de chauffe à pleine puissance",
  "analysis.model.b": "B – coefficient de pertes",
  "analysis.model.tau": "Constante de temps de la pièce",
  "analysis.model.tau_unreliable": "pas encore fiable",
  "analysis.model.dead_time": "Temps mort",
  "analysis.model.response": "Constante de réponse",
  "analysis.model.note": "A indique à quelle vitesse le chauffage réchauffe la pièce à pleine puissance, B à quelle vitesse la pièce perd sa chaleur. Le temps mort est le délai avant que la température commence à monter, la constante de réponse le reste du retard de l'émetteur.",
  "analysis.learning.title": "Apprentissage",
  "analysis.learning.state": "État",
  "analysis.learning.active": "Actif",
  "analysis.learning.step": "Étape",
  "analysis.learning.count_a": "Mesures de A",
  "analysis.learning.count_b": "Mesures de B",
  "analysis.charts.model": "A et B sur 24 heures",
  "analysis.charts.model_note": "Les bandes montrent l'étape d'apprentissage et, quand il est suspendu, sa cause.",
  "analysis.charts.regulation": "Régulation sur 24 heures",
  "analysis.charts.gains_note": "Kp et Ki transforment l'écart à la consigne et son cumul en puissance de chauffe ; SmartPI les adapte à la pièce.",
  "analysis.charts.integral_note": "L'intégrale cumule l'écart à la consigne dans le temps (°C·min) : elle corrige ce que le modèle n'explique pas.",
  "analysis.series.a": "A",
  "analysis.series.b": "B",
  "analysis.series.stage": "Étape d'apprentissage",
  "analysis.series.block": "Apprentissage suspendu par",
  "analysis.series.kp": "Kp",
  "analysis.series.ki": "Ki",
  "analysis.series.integral": "Intégrale",
  "unit.minutes": "{n} min",
  "unit.hours": "{n} h",
  // Calibration : indicateur du widget d'état et bloc de la page de régulation
  "common.yes": "Oui",
  "common.no": "Non",
  "calibration.indicator.automatic": "Calibration automatique",
  "calibration.indicator.requested": "Calibration demandée",
  "calibration.indicator.unknown": "Calibration",
  "calibration.step.waiting": "attente entre deux impulsions",
  "calibration.step.rest": "repos avant une impulsion",
  "calibration.step.full_power": "impulsion à pleine puissance",
  "calibration.step.stop": "chauffage arrêté",
  "analysis.calibration.title": "Calibration",
  "analysis.calibration.result": "Dernier résultat",
  "analysis.calibration.confirmed": "Réponse confirmée (temps mort et retard de l'émetteur)",
  "analysis.calibration.responses": "Réponses lues",
  "analysis.calibration.rate": "Lectures de la vitesse de chauffe",
  "analysis.calibration.pulses": "Impulsions faites",
  "analysis.calibration.interruptions": "Impulsions interrompues",
  "analysis.calibration.no_interruptions": "aucune",
  "analysis.calibration.automatic": "Calibration automatique",
  "analysis.calibration.last": "Dernière calibration",
  "analysis.calibration.note": "Une calibration mesure d'abord comment le chauffage répond (temps mort et retard de l'émetteur) ; la vitesse de chauffe vient ensuite.",
  "calibration.result.in_progress": "En cours",
  "calibration.result.confirmed": "Réponse confirmée",
  "calibration.result.readings_agree": "Lectures concordantes",
  "calibration.result.pulses_done": "Trois impulsions faites, réponse non confirmée",
  "calibration.result.time_limit": "Délai atteint",
  "calibration.result.cancelled": "Annulée",
  "calibration.rate.agree": "Lectures concordantes",
  "calibration.rate.disagree": "Lectures divergentes",
  "calibration.rate.not_read": "Non lue",
  "calibration.interruption.setpoint_change": "Changement de consigne",
  "calibration.interruption.stopped": "Thermostat arrêté",
  "calibration.interruption.mode_change": "Changement de mode",
  "calibration.interruption.learning_paused": "Apprentissage en pause",
  "calibration.interruption.heating_unavailable": "Chauffage indisponible",
  "calibration.interruption.disturbance": "Perturbation",
  "calibration.interruption.water_missing": "Température de l'eau manquante",
  "calibration.interruption.water_waiting": "Attente d'un échantillon d'eau",
  "calibration.auto.not_needed": "Inutile",
  "calibration.auto.waiting_update": "Attente : 3 jours après la mise à jour",
  "calibration.auto.waiting_night": "Attente d'une nuit calme",
  "calibration.auto.waiting_night_unconfirmed": "Attente d'une nuit calme (réponse non confirmée)",
  "calibration.auto.in_progress": "En cours",
  "calibration.auto.attempts_used": "Tentatives épuisées",
  "calibration.auto.position_unknown": "Localisation du logement inconnue",
  "section.title": "Paramètres SmartPI",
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
}, Bd = {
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
  "wait.water_waiting.title": "Warten auf die erste Wassermessung",
  "wait.water_waiting.hint": "Die Wassertemperatur wird gemessen, sobald der Heizkörper 5 Minuten am Stück in Betrieb ist.",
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
  // Analysis page
  "menu.group": "SmartPI",
  "analysis.title": "Regelung",
  "analysis.heading": "SmartPI-Regelung",
  "analysis.model.title": "Raummodell",
  "analysis.model.a": "A – Aufheizrate bei voller Leistung",
  "analysis.model.b": "B – Wärmeverlustkoeffizient",
  "analysis.model.tau": "Zeitkonstante des Raums",
  "analysis.model.tau_unreliable": "noch nicht zuverlässig",
  "analysis.model.dead_time": "Totzeit",
  "analysis.model.response": "Antwortzeitkonstante",
  "analysis.model.note": "A gibt an, wie schnell die Heizung den Raum bei voller Leistung erwärmt, B, wie schnell der Raum Wärme verliert. Die Totzeit ist die Verzögerung, bevor die Temperatur zu steigen beginnt, die Antwortzeitkonstante der Rest der Trägheit des Heizkörpers.",
  "analysis.learning.title": "Lernen",
  "analysis.learning.state": "Zustand",
  "analysis.learning.active": "Aktiv",
  "analysis.learning.step": "Schritt",
  "analysis.learning.count_a": "Messungen von A",
  "analysis.learning.count_b": "Messungen von B",
  "analysis.charts.model": "A und B über 24 Stunden",
  "analysis.charts.model_note": "Die Bänder zeigen den Lernschritt und, wenn das Lernen ausgesetzt ist, die Ursache.",
  "analysis.charts.regulation": "Regelung über 24 Stunden",
  "analysis.charts.gains_note": "Kp und Ki setzen die Abweichung vom Sollwert und ihre Summe in Heizleistung um; SmartPI passt sie an den Raum an.",
  "analysis.charts.integral_note": "Das Integral summiert die Abweichung vom Sollwert über die Zeit (°C·min): Es korrigiert, was das Modell nicht erklärt.",
  "analysis.series.a": "A",
  "analysis.series.b": "B",
  "analysis.series.stage": "Lernschritt",
  "analysis.series.block": "Lernen ausgesetzt durch",
  "analysis.series.kp": "Kp",
  "analysis.series.ki": "Ki",
  "analysis.series.integral": "Integral",
  "unit.minutes": "{n} min",
  "unit.hours": "{n} h",
  // Kalibrierung: Anzeige des Status-Widgets und Block der Regelungsseite
  "common.yes": "Ja",
  "common.no": "Nein",
  "calibration.indicator.automatic": "Automatische Kalibrierung",
  "calibration.indicator.requested": "Kalibrierung angefordert",
  "calibration.indicator.unknown": "Kalibrierung",
  "calibration.step.waiting": "Warten zwischen zwei Impulsen",
  "calibration.step.rest": "Ruhe vor einem Impuls",
  "calibration.step.full_power": "Impuls mit voller Leistung",
  "calibration.step.stop": "Heizung gestoppt",
  "analysis.calibration.title": "Kalibrierung",
  "analysis.calibration.result": "Letztes Ergebnis",
  "analysis.calibration.confirmed": "Antwort bestätigt (Totzeit und Trägheit des Heizkörpers)",
  "analysis.calibration.responses": "Gelesene Antworten",
  "analysis.calibration.rate": "Messungen der Aufheizrate",
  "analysis.calibration.pulses": "Ausgeführte Impulse",
  "analysis.calibration.interruptions": "Unterbrochene Impulse",
  "analysis.calibration.no_interruptions": "keine",
  "analysis.calibration.automatic": "Automatische Kalibrierung",
  "analysis.calibration.last": "Letzte Kalibrierung",
  "analysis.calibration.note": "Eine Kalibrierung misst zuerst, wie die Heizung antwortet (Totzeit und Trägheit des Heizkörpers); die Aufheizrate kommt danach.",
  "calibration.result.in_progress": "Läuft",
  "calibration.result.confirmed": "Antwort bestätigt",
  "calibration.result.readings_agree": "Messungen stimmen überein",
  "calibration.result.pulses_done": "Drei Impulse ausgeführt, Antwort nicht bestätigt",
  "calibration.result.time_limit": "Zeitlimit erreicht",
  "calibration.result.cancelled": "Abgebrochen",
  "calibration.rate.agree": "Messungen stimmen überein",
  "calibration.rate.disagree": "Messungen weichen ab",
  "calibration.rate.not_read": "Nicht gelesen",
  "calibration.interruption.setpoint_change": "Sollwertänderung",
  "calibration.interruption.stopped": "Thermostat gestoppt",
  "calibration.interruption.mode_change": "Moduswechsel",
  "calibration.interruption.learning_paused": "Lernen pausiert",
  "calibration.interruption.heating_unavailable": "Heizung nicht verfügbar",
  "calibration.interruption.disturbance": "Störung",
  "calibration.interruption.water_missing": "Wassertemperatur fehlt",
  "calibration.interruption.water_waiting": "Warten auf eine Wasserprobe",
  "calibration.auto.not_needed": "Nicht nötig",
  "calibration.auto.waiting_update": "Warten: 3 Tage nach dem Update",
  "calibration.auto.waiting_night": "Warten auf eine ruhige Nacht",
  "calibration.auto.waiting_night_unconfirmed": "Warten auf eine ruhige Nacht (Antwort nicht bestätigt)",
  "calibration.auto.in_progress": "Läuft",
  "calibration.auto.attempts_used": "Versuche aufgebraucht",
  "calibration.auto.position_unknown": "Standort des Hauses unbekannt",
  "section.title": "SmartPI-Einstellungen",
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
}, At = _d(Nd, { fr: Fd, de: Bd }), { t: y } = At, ye = "background-color: var(--vtherm-surface, var(--card-background-color)); border: 1px solid var(--vtherm-border, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); display: block", Nt = ke`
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
`, Yi = class Yi extends we {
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
    const r = $s(e, this.thermostatId);
    return this._discovered = { entities: e.entities, devices: e.devices, id: this.thermostatId, result: r }, r;
  }
  /** The state of the climate entity, undefined when it is not found. */
  get climateState() {
    const e = this.smartPiEntities.climate;
    return e === void 0 ? void 0 : this.hass?.states[e];
  }
  /** The published diagnostics, undefined when the sensor is missing, inactive, unavailable or has no `live` attribute. */
  get diagnostics() {
    const e = this.smartPiEntities.sensor;
    return e === void 0 ? void 0 : Id(this.hass?.states[e]);
  }
  _takeSnapshot(e) {
    const { sensor: t, climate: r } = this.smartPiEntities;
    return {
      sensor: t === void 0 ? void 0 : e.states[t],
      climate: r === void 0 ? void 0 : e.states[r],
      unit: Xi(e),
      language: e.language,
      locale: e.locale?.language
    };
  }
  shouldUpdate(e) {
    const t = this.hass, r = e.size === 1 && e.has("hass");
    if (t === void 0)
      return !0;
    const n = this._takeSnapshot(t), s = this._snapshot;
    return this._snapshot = n, !r || s === void 0 ? !0 : s.sensor !== n.sensor || s.climate !== n.climate || s.unit !== n.unit || s.language !== n.language || s.locale !== n.locale;
  }
  updated(e) {
    super.updated(e), e.has("hass") && this._syncLanguage();
  }
  /** Adopt the language of the dashboard, and draw again once its catalog is loaded. */
  _syncLanguage() {
    const e = this.hass?.language;
    e === void 0 || e === At.language || At.setLanguage(e).then(() => this.requestUpdate());
  }
  /** A value that may be missing: the dash is hidden from a screen reader, which hears "unavailable" instead. */
  value(e) {
    return e === C ? g`<span class="missing"><span aria-hidden="true">${C}</span><span class="sr-only">${y("common.unavailable")}</span></span>` : g`${e}`;
  }
  /** The note shown instead of the content when the diagnostics are not available. */
  renderUnavailable(e) {
    return g`<h2>${e}</h2>
      <p class="note" role="status">${y("status.unavailable")}</p>`;
  }
  /** A bar that shows a percentage, or nothing when the value is missing. */
  renderBar(e, t) {
    if (e === void 0)
      return f;
    const r = Math.min(100, Math.max(0, e));
    return g`<div class="bar" role="progressbar" aria-label=${t} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${r}>
      <div style=${`width: ${r}%`}></div>
    </div>`;
  }
};
Yi.properties = {
  hass: { attribute: !1 },
  narrow: { attribute: !1, type: Boolean },
  thermostatId: { type: String },
  // Changes with the language of the user, so that the texts are drawn again.
  language: { type: String }
};
let ne = Yi;
const di = ["discovery", "learning", "ready"], qd = {
  discovery: "step.discovery",
  learning: "step.learning",
  ready: "step.ready"
}, jd = {
  discovery: "mdi:magnify",
  learning: "mdi:school-outline",
  ready: "mdi:check-decagram-outline"
}, Ts = "measurement pulses", Ud = {
  off: { key: "activity.off", icon: "mdi:power" },
  "waiting for the room temperature": { key: "activity.no_temperature", icon: "mdi:thermometer-alert" },
  "calibration pulse": { key: "activity.calibration", icon: "mdi:tune-vertical" },
  "measurement pulse": { key: "activity.measurement", icon: "mdi:pulse" },
  "discovery cycle": { key: "activity.discovery", icon: "mdi:swap-vertical" },
  "power cut": { key: "activity.cut", icon: "mdi:fire-off" },
  "full power": { key: "activity.full", icon: "mdi:fire" },
  "at setpoint": { key: "activity.at_setpoint", icon: "mdi:equal" },
  "approaching setpoint": { key: "activity.approaching", icon: "mdi:trending-up" }
}, Gd = "idle", Wd = {
  waiting: "calibration.step.waiting",
  rest: "calibration.step.rest",
  "full power": "calibration.step.full_power",
  stop: "calibration.step.stop"
}, Kd = {
  "in progress": "calibration.result.in_progress",
  "response confirmed": "calibration.result.confirmed",
  "readings agree": "calibration.result.readings_agree",
  "pulses done": "calibration.result.pulses_done",
  "time limit": "calibration.result.time_limit",
  cancelled: "calibration.result.cancelled"
}, Vd = {
  agree: "calibration.rate.agree",
  disagree: "calibration.rate.disagree",
  "not read": "calibration.rate.not_read"
}, Xd = {
  "setpoint change": "calibration.interruption.setpoint_change",
  "thermostat stopped": "calibration.interruption.stopped",
  "mode change": "calibration.interruption.mode_change",
  "learning paused": "calibration.interruption.learning_paused",
  "heating unavailable": "calibration.interruption.heating_unavailable",
  disturbance: "calibration.interruption.disturbance",
  "water temperature missing": "calibration.interruption.water_missing",
  "waiting for water sample": "calibration.interruption.water_waiting"
}, Yd = {
  "not needed": "calibration.auto.not_needed",
  "waiting: 3 days after the update": "calibration.auto.waiting_update",
  "waiting: quiet night": "calibration.auto.waiting_night",
  "waiting: quiet night (response not confirmed)": "calibration.auto.waiting_night_unconfirmed",
  "waiting: quiet night (first model not measured)": "calibration.auto.waiting_night_unconfirmed",
  "in progress": "calibration.auto.in_progress",
  "attempts used": "calibration.auto.attempts_used",
  "home position unknown": "calibration.auto.position_unknown"
}, Zd = "paused", Es = {
  paused: { title: "wait.paused.title", hint: "wait.paused.hint", tone: "warning" },
  disturbance: { title: "wait.disturbance.title", hint: "wait.disturbance.hint", tone: "warning" },
  "heating unavailable": { title: "wait.heating_unavailable.title", hint: "wait.heating_unavailable.hint", tone: "warning" },
  "water temperature missing": { title: "wait.water_missing.title", hint: "wait.water_missing.hint", tone: "warning" },
  "waiting for water sample": { title: "wait.water_waiting.title", hint: "wait.water_waiting.hint", tone: "info" },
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
function Jd(i, e) {
  switch (i) {
    case "discovery":
      return e === Ts ? "stepline.discovery_pulses" : "stepline.discovery_bootstrap";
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
function He(i, e) {
  return e !== void 0 && Object.hasOwn(i, e) ? i[e] : void 0;
}
const Qd = "vtherm-smartpi-history", eu = {
  discovery: "step.discovery",
  learning: "step.learning",
  ready: "step.ready",
  "to confirm": "step.to_confirm"
}, tu = 90, Zi = class Zi extends ne {
  /** The charts, built again only when the sensor or the language changes, so that the history is not fetched at every draw. */
  _chartsFor(e) {
    const t = `${e}|${this.hass?.language ?? ""}`;
    if (this._charts?.key !== t) {
      const r = Ld(e, {
        a: y("analysis.series.a"),
        b: y("analysis.series.b"),
        stage: y("analysis.series.stage"),
        block: y("analysis.series.block"),
        kp: y("analysis.series.kp"),
        ki: y("analysis.series.ki"),
        integral: y("analysis.series.integral")
      });
      this._charts = { key: t, charts: r };
    }
    return this._charts.charts;
  }
  render() {
    const e = this.smartPiEntities.sensor, t = e === void 0 ? void 0 : Od(this.hass?.states[e]);
    if (e === void 0 || t === void 0)
      return g`<h1>${y("analysis.heading")}</h1>
        <ha-card style=${ye}><div class="card-content"><p class="note" role="status">${y("status.unavailable")}</p></div></ha-card>`;
    const r = this._chartsFor(e);
    return g`<h1>${y("analysis.heading")}</h1>
      <div class="cards">
        <div class="summary">
          <ha-card style=${ye}>
            <vtherm-smartpi-status-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-status-widget>
          </ha-card>
          <ha-card style=${ye}>
            <vtherm-smartpi-heating-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-heating-widget>
          </ha-card>
        </div>
        <ha-card style=${ye}><div class="card-content">${this._renderModel(t)}${this._renderLearning(t)}${this._renderCalibration(t)}</div></ha-card>
        <ha-card style=${ye}>
          <div class="card-content">
            <h2>${y("analysis.charts.model")}</h2>
            ${this._renderChart(r.model)}
            <p class="note">${y("analysis.charts.model_note")}</p>
          </div>
        </ha-card>
        <ha-card style=${ye}>
          <div class="card-content">
            <h2>${y("analysis.charts.regulation")}</h2>
            ${this._renderChart(r.gains)}
            <p class="note">${y("analysis.charts.gains_note")}</p>
            ${this._renderChart(r.integral)}
            <p class="note">${y("analysis.charts.integral_note")}</p>
          </div>
        </ha-card>
      </div>`;
  }
  _renderModel(e) {
    const t = this.hass;
    if (t === void 0)
      return g``;
    const r = e.tauReliable ? this._withUnit(X(e.tauHours, t, 1), "h") : g`<span class="missing">${y("analysis.model.tau_unreliable")}</span>`;
    return g`<h2>${y("analysis.model.title")}</h2>
      <dl>
        ${this._item("analysis.model.a", this._withUnit(X(e.a, t, 2), "°C/h"))}
        ${this._item("analysis.model.b", this._withUnit(X(e.b, t, 3), "h⁻¹"))}
        ${this._item("analysis.model.tau", r)}
        ${this._item("analysis.model.dead_time", this.value(this._duration(e.deadTimeSeconds)))}
        ${this._item("analysis.model.response", this.value(this._duration(e.responseSeconds)))}
      </dl>
      <p class="note">${y("analysis.model.note")}</p>`;
  }
  _renderLearning(e) {
    const t = this.diagnostics?.step, r = t === void 0 ? void 0 : He(eu, t), n = e.blockReason === void 0 ? void 0 : He(Es, e.blockReason), s = e.blockReason === void 0 ? y("analysis.learning.active") : n !== void 0 ? y(n.title) : e.blockReason;
    return g`<h3>${y("analysis.learning.title")}</h3>
      <dl>
        ${this._item("analysis.learning.state", g`${s}`)}
        ${this._item("analysis.learning.step", this.value(r !== void 0 ? y(r) : t ?? C))}
        ${this._item("analysis.learning.count_a", this._count(e.countA, e.targetA, y("analysis.learning.count_a")))}
        ${this._item("analysis.learning.count_b", this._count(e.countB, e.targetB, y("analysis.learning.count_b")))}
      </dl>`;
  }
  /** The last calibration: whether it confirmed the response model (the aim), then what it read and what is left to do. */
  _renderCalibration(e) {
    const t = this.hass;
    if (t === void 0)
      return g``;
    const r = e.calibration;
    return g`<h3>${y("analysis.calibration.title")}</h3>
      <dl>
        ${this._item("analysis.calibration.result", this.value(this._known(Kd, r.result)))}
        ${this._item("analysis.calibration.confirmed", this.value(this._yesNo(r.responseConfirmed)))}
        ${this._item("analysis.calibration.responses", this.value(X(r.responsesRead, t, 0)))}
        ${this._item("analysis.calibration.rate", this.value(this._known(Vd, r.heatingRateReading)))}
        ${this._item("analysis.calibration.pulses", this.value(X(r.pulsesDone, t, 0)))}
        ${this._item("analysis.calibration.interruptions", this._interruptions(r.interruptions))}
        ${this._item("analysis.calibration.automatic", this.value(this._known(Yd, r.automaticStatus)))}
        ${this._item("analysis.calibration.last", this.value(hn(r.lastTime, t)))}
      </dl>
      <p class="note">${y("analysis.calibration.note")}</p>`;
  }
  /** The text of a code of a table, the code as it is when unknown, the dash when missing. */
  _known(e, t) {
    if (t === void 0)
      return C;
    const r = He(e, t);
    return r === void 0 ? t : y(r);
  }
  _yesNo(e) {
    return e === void 0 ? C : y(e ? "common.yes" : "common.no");
  }
  /** The interrupted pulses with their reason and time, `none` for an empty list, the dash when the list is not published. */
  _interruptions(e) {
    const t = this.hass;
    return t === void 0 || e === void 0 ? this.value(C) : e.length === 0 ? g`${y("analysis.calibration.no_interruptions")}` : g`<ul>
      ${e.map((r) => g`<li>${this._known(Xd, r.reason)} (${hn(r.at, t)})</li>`)}
    </ul>`;
  }
  _renderChart(e) {
    return g`<vtherm-smartpi-history
      class="chart"
      .hass=${this.hass}
      .config=${e}
      .language=${this.hass?.language}
      .showControls=${!1}
      .toolsOpen=${!1}
      .showExportButton=${!1}
      .showImportButton=${!1}
      .showLineModeButtons=${!1}
      .showTimeRangeSelector=${!1}
    ></vtherm-smartpi-history>`;
  }
  _item(e, t) {
    return g`<div><dt>${y(e)}</dt><dd>${t}</dd></div>`;
  }
  /** A formatted number followed by its unit, or the dash alone. */
  _withUnit(e, t) {
    return e === C ? this.value(C) : g`${e} ${t}`;
  }
  /** A duration in minutes, or in hours above an hour and a half, or the dash. */
  _duration(e) {
    const t = this.hass;
    if (t === void 0 || e === void 0)
      return C;
    const r = e / 60;
    return r < tu ? y("unit.minutes", { n: X(r, t, 0) }) : y("unit.hours", { n: X(r / 60, t, 1) });
  }
  /** The measurements done against their target, with a bar, or the dash. */
  _count(e, t, r) {
    return e === void 0 ? this.value(C) : t === void 0 || t <= 0 ? g`${e}` : g`${e} / ${t}${this.renderBar(Math.min(e, t) / t * 100, r)}`;
  }
};
Zi.styles = [
  Nt,
  ke`
      h1 {
        font-size: 1.5rem;
        font-weight: 400;
        margin: 0 0 16px;
      }
      .cards {
        display: grid;
        gap: 16px;
      }
      .summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 16px;
      }
      .card-content {
        padding: 16px;
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px 16px;
        margin: 0 0 12px;
      }
      dl div {
        min-width: 0;
      }
      dt {
        color: var(--secondary-text-color);
        font-size: 0.875rem;
        overflow-wrap: anywhere;
      }
      dd {
        margin: 2px 0 0;
        font-size: 1.125rem;
        font-weight: 500;
      }
      dd ul {
        list-style: none;
        margin: 0;
        padding: 0;
        font-size: 0.875rem;
        font-weight: 400;
      }
      dd .bar {
        margin-top: 4px;
      }
      .chart {
        display: flex;
        width: 100%;
        min-width: 0;
        height: min(360px, 46vh);
        min-height: 260px;
        --better-history-min-height: 0px;
      }
      .chart + .note {
        margin-top: 8px;
      }
      .note + .chart {
        margin-top: 16px;
      }
    `
];
let $i = Zi;
const iu = "I:FREEZE(hvac_off)", ru = /* @__PURE__ */ new Set(["Hysteresis", "Calibration"]), nu = 0.05, su = 3600, Ps = 24 * 3600;
function ui(i) {
  return typeof i == "number" && Number.isFinite(i) ? i : void 0;
}
function Je(i) {
  return typeof i == "object" && i !== null ? i : void 0;
}
function au(i) {
  if (!Array.isArray(i))
    return [];
  const e = [];
  for (const t of i) {
    const r = Je(t), n = ui(r?.lu);
    if (r === void 0 || n === void 0)
      continue;
    const s = Je(Je(r.a)?.history), a = Je(s?.temperature), o = a?.integral_mode, l = Je(s?.control)?.phase;
    e.push({
      time: n,
      indoor: ui(a?.indoor),
      setpoint: ui(a?.setpoint),
      integralMode: typeof o == "string" ? o : void 0,
      phase: typeof l == "string" ? l : void 0
    });
  }
  return e;
}
function ou(i) {
  return i > 0 ? 1 : i < 0 ? -1 : 0;
}
function lu(i, e, t) {
  const r = [...i].sort((l, c) => l.time - c.time), n = [];
  let s, a = !1, o;
  return r.forEach((l, c) => {
    const { indoor: d, setpoint: h } = l;
    h !== void 0 && (s !== void 0 && Math.abs(h - s) >= nu - 1e-9 && (a = !0, o = void 0), s = h);
    let p = !1;
    if (a && d !== void 0 && h !== void 0) {
      const $ = ou(d - h);
      o === void 0 ? (o = $, p = $ === 0) : p = $ !== o, p && (a = !1);
    }
    const u = Math.max(l.time, e), _ = Math.min(r[c + 1]?.time ?? t, t) - u;
    _ > 0 && d !== void 0 && h !== void 0 && l.integralMode !== iu && !(l.phase !== void 0 && ru.has(l.phase)) && !a && n.push({ seconds: _, error: d - h });
  }), n;
}
function cu(i) {
  const e = [...i].sort((n, s) => n.value - s.value), t = e.reduce((n, s) => n + s.seconds, 0);
  if (t <= 0)
    return;
  let r = 0;
  for (const n of e)
    if (r += n.seconds, r >= t / 2)
      return n.value;
  return e[e.length - 1]?.value;
}
function du(i, e) {
  const t = e.start ?? e.end - Ps, r = lu(i, t, e.end), n = r.reduce((l, c) => l + c.seconds, 0);
  if (n < su)
    return { keptSeconds: n, enough: !1, typicalDeviation: void 0, largestOvershoot: void 0 };
  const s = e.cool === !0 ? -1 : 1, a = cu(r.map((l) => ({ value: Math.abs(l.error), seconds: l.seconds })));
  let o = Number.NEGATIVE_INFINITY;
  for (const l of r)
    o = Math.max(o, s * l.error);
  return { keptSeconds: n, enough: !0, typicalDeviation: a, largestOvershoot: o };
}
const uu = 300 * 1e3, hu = 60 * 1e3, ft = /* @__PURE__ */ new Map();
function pu(i, e, t = Date.now()) {
  const r = ft.get(e);
  if (r !== void 0 && t - r.at < r.ttl)
    return r.result;
  const n = i.callWS({
    type: "history/history_during_period",
    start_time: new Date(t - Ps * 1e3).toISOString(),
    end_time: new Date(t).toISOString(),
    entity_ids: [e],
    minimal_response: !1,
    no_attributes: !1
  }).then((a) => au(a?.[e])), s = { at: t, ttl: uu, result: n };
  return ft.set(e, s), n.catch(() => {
    ft.get(e) === s && ft.set(e, { at: t, ttl: hu, result: n });
  }), n;
}
const It = class It extends ne {
  constructor() {
    super(), this._status = "idle", this._samples = [];
  }
  willUpdate(e) {
    super.willUpdate(e), this._readHistory();
  }
  /** Read the history when the summary is shown, and again when the cached answer is older than a few minutes. */
  _readHistory() {
    const e = this.hass, t = this.smartPiEntities.sensor, r = this.diagnostics;
    if (e === void 0 || t === void 0 || r === void 0 || r.step === "discovery")
      return;
    const n = pu(e, t);
    n === this._requested && t === this._requestedSensor || (t !== this._requestedSensor && (this._samples = []), this._requested = n, this._requestedSensor = t, this._samples.length === 0 && (this._status = "loading"), n.then(
      (s) => {
        this._requested === n && (this._samples = s, this._status = "ready");
      },
      () => {
        this._requested === n && (this._status = "error");
      }
    ));
  }
  render() {
    const e = this.hass, t = y("widget.heating.title");
    if (e === void 0 || this.thermostatId === "")
      return g``;
    const r = this.diagnostics;
    return r === void 0 ? this.renderUnavailable(t) : g`<h2>${t}</h2>
      ${this._renderPower(r)} ${this._renderDeviation(r)} ${this._renderSummary(r)}`;
  }
  /** The heating power applied, as a bar and a number. */
  _renderPower(e) {
    const t = this.hass;
    return g`<div class="power">
      <div class="row"><span>${y("heating.power")}</span> <strong>${this.value(Ms(e.powerPercent, t))}</strong></div>
      ${this.renderBar(e.powerPercent, y("heating.power"))}
    </div>`;
  }
  /** The deviation of the room from the setpoint now. */
  _renderDeviation(e) {
    const t = this.hass, r = un(Hd(e.indoor, e.setpoint), t, 1, !0);
    return g`<dl>
      <dt>${y("heating.deviation")}</dt>
      <dd>${this.value(r)}</dd>
    </dl>`;
  }
  /** A hint reached by the keyboard: its text is the accessible name and the tooltip. */
  _renderHint() {
    const e = y("heating.tooltip");
    return g`<span class="info" tabindex="0" role="img" title=${e} aria-label=${e}><ha-icon icon="mdi:information-outline"></ha-icon></span>`;
  }
  /** The summary of the last 24 hours, or the reason why there is none. */
  _renderSummary(e) {
    const t = this.hass;
    if (e.step === "discovery")
      return g`<p class="note">${y("heating.after_discovery")}</p>`;
    if (this._status === "error")
      return g`<p class="note" role="status">${y("heating.history_unavailable")}</p>`;
    if (this._status !== "ready")
      return g`<dl aria-busy="true">
        <dt>${y("heating.typical")}</dt>
        <dd>${this.value(C)}</dd>
        <dt>${y("heating.overshoot")}</dt>
        <dd>${this.value(C)}</dd>
      </dl>`;
    const r = du(this._samples, { end: Date.now() / 1e3, cool: this.climateState?.state === "cool" });
    if (!r.enough)
      return g`<p class="note" role="status">${y("heating.not_enough")}</p>`;
    const n = r.largestOvershoot, s = n === void 0 ? C : Math.round(n * 10) <= 0 ? y("heating.none") : un(n, t, 1, !0);
    return g`<dl>
      <dt>${y("heating.typical")} ${this._renderHint()}</dt>
      <dd>${this.value(zd(r.typicalDeviation, t))}</dd>
      <dt>${y("heating.overshoot")} ${this._renderHint()}</dt>
      <dd>${this.value(s)}</dd>
    </dl>`;
  }
};
It.properties = {
  ...ne.properties,
  _status: { state: !0 },
  _samples: { state: !0 }
}, It.styles = [
  Nt,
  ke`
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
let ki = It;
const Me = "vtherm_smartpi";
function gu(i) {
  if (typeof i == "object" && i !== null && "code" in i) {
    const e = i.code;
    return typeof e == "string" ? e : void 0;
  }
}
function pn(i) {
  if (i instanceof Error)
    return i.message;
  if (typeof i == "object" && i !== null && "message" in i) {
    const e = i.message;
    return typeof e == "string" ? e : "";
  }
  return "";
}
function As(i) {
  return i === void 0 || i === "" ? {} : { thermostat: i };
}
function mu(i, e) {
  return i.callWS({ type: `${Me}/config/get`, ...As(e) });
}
function fu(i, e, t) {
  return i.callWS({ type: `${Me}/config/save`, ...As(e), values: t });
}
function _u(i, e, t) {
  return i.callWS({ type: `${Me}/config/scope`, thermostat: e, scope: t });
}
const hi = /* @__PURE__ */ new Map();
async function gn(i, e, t) {
  return { ...(await i.callWS({ type: "frontend/get_translations", language: e, category: t, integration: [Me] })).resources };
}
function mn(i) {
  const e = i.language, t = hi.get(e);
  if (t !== void 0)
    return t;
  const r = Promise.all([gn(i, e, "options"), gn(i, e, "selector")]).then(
    ([n, s]) => ({ resources: { ...n, ...s } }),
    () => (hi.delete(e), { resources: {} })
  );
  return hi.set(e, r), r;
}
const yu = ["essential", "learning_block", "valve", "water", "advanced"], fn = {
  essential: "settings.section.essential",
  learning_block: "settings.section.learning_block",
  valve: "settings.section.valve",
  water: "settings.section.water",
  advanced: "settings.section.advanced"
}, vu = "advanced", bu = ["init", "valve_curve", "water_curve"], wu = {
  smart_pi_min_valve: "valve_curve",
  smart_pi_knee_valve: "valve_curve",
  smart_pi_max_valve: "valve_curve",
  smart_pi_water_emitter: "water_curve",
  smart_pi_water_use_sensor: "water_curve",
  smart_pi_water_sensor: "water_curve"
}, _n = {
  invalid_type: "settings.error.invalid_type",
  out_of_range: "settings.error.out_of_range",
  unknown_field: "settings.error.unknown_field",
  not_available: "settings.error.not_available",
  required: "settings.error.required",
  valve_min_not_below_knee: "settings.error.valve_min_not_below_knee",
  valve_knee_not_below_max: "settings.error.valve_knee_not_below_max"
};
function xu(i) {
  const e = /* @__PURE__ */ new Map();
  for (const n of i) {
    const s = e.get(n.section) ?? [];
    s.push(n), e.set(n.section, s);
  }
  const t = yu;
  return [...t.filter((n) => e.has(n)), ...[...e.keys()].filter((n) => !t.includes(n))].map((n) => ({ section: n, fields: e.get(n) ?? [] }));
}
function yn(i, e) {
  return i.visible_when !== void 0 && !e[i.visible_when];
}
function Mi(i, e) {
  if (Object.is(i, e))
    return !0;
  if (Array.isArray(i) && Array.isArray(e))
    return i.length === e.length && i.every((t, r) => Mi(t, e[r]));
  if (typeof i == "object" && typeof e == "object" && i !== null && e !== null && !Array.isArray(i) && !Array.isArray(e)) {
    const t = i, r = e, n = Object.keys(t);
    return n.length === Object.keys(r).length && n.every((s) => Object.hasOwn(r, s) && Mi(t[s], r[s]));
  }
  return !1;
}
function Su(i, e) {
  const t = {};
  for (const [r, n] of Object.entries(e))
    Mi(n, i[r]) || (t[r] = n);
  return t;
}
function $u(i, e) {
  if (e == null || e === "")
    return null;
  if (i.kind === "number") {
    const t = typeof e == "string" ? Number(e.trim()) : e;
    return typeof t == "number" && Number.isFinite(t) ? t : null;
  }
  return i.kind === "boolean" ? e === !0 : e;
}
function Is(i, e) {
  return i.unit === "temperature" ? e.config?.unit_system?.temperature : i.unit;
}
const ku = 25;
function Mu(i, e, t) {
  switch (i.kind) {
    case "number": {
      const r = Is(i, e), n = {
        type: "number",
        key: i.key,
        ...i.min === void 0 ? {} : { min: i.min },
        ...i.max === void 0 ? {} : { max: i.max },
        ...i.step === void 0 ? {} : { step: i.step },
        ...r === void 0 ? {} : { unit: r }
      }, s = mt(n);
      return "number" in s && i.step !== void 0 && i.step >= ku ? { number: { ...s.number, mode: "slider" } } : s;
    }
    case "select":
      return mt({ type: "select", key: i.key, options: (i.options ?? []).map((r) => ({ value: r, label: t(r) })), mode: "dropdown" });
    case "entity":
      return mt({
        type: "entity",
        key: i.key,
        ...i.domains === void 0 ? {} : { domains: i.domains },
        ...i.device_class === void 0 ? {} : { device_classes: [i.device_class] }
      });
    default:
      return mt({ type: "boolean", key: i.key });
  }
}
function Cs(i, e, t) {
  const r = wu[e.key] ?? "init";
  for (const n of [r, ...bu.filter((s) => s !== r)]) {
    const s = i.resources[`component.${Me}.options.step.${n}.${t}.${e.key}`];
    if (s !== void 0 && s !== "")
      return s;
  }
}
function vn(i, e) {
  return Cs(i, e, "data") ?? e.key;
}
function Tu(i, e) {
  return Cs(i, e, "data_description");
}
function bn(i, e, t) {
  return i.resources[`component.${Me}.selector.${e.key}.options.${t}`] ?? t;
}
function Eu(i, e) {
  return i.resources[`component.${Me}.options.error.${e}`];
}
const Pu = "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z", Au = "vtherm_smartpi", Iu = {
  resume: { service: "set_smartpi_learning", data: { learning_enabled: !0 } },
  calibrate: { service: "force_smartpi_calibration", data: {} },
  reset: { service: "reset_smartpi_learning", data: {} }
};
function V(i) {
  return customElements.get(i) !== void 0;
}
const Ct = class Ct extends ne {
  constructor() {
    super(), this._request = 0, this._retry = () => {
      this._start(this.thermostatId);
    }, this._discard = () => {
      this._state !== void 0 && (this._adopt(this._state), this._notice = void 0);
    }, this._onSave = async (e) => {
      const t = e.currentTarget;
      if (!this._dirty || this._busy || this._readOnly)
        return;
      const r = typeof t.actionSuccess == "function";
      r && (t.progress = !0);
      const n = await this._save();
      r && (t.progress = !1, n === "success" ? t.actionSuccess?.() : t.actionError?.());
    }, this._customize = () => {
      this._switchTo("dedicated");
    }, this._useDefaults = () => {
      this._ask(y("settings.scope.use_defaults"), y("settings.scope.confirm"), () => this._switchTo("global"));
    }, this._cancelConfirm = () => {
      this._confirm = void 0;
    }, this._acceptConfirm = () => {
      const e = this._confirm;
      this._confirm = void 0, e !== void 0 && e.run();
    }, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._labels = { resources: {} }, this._controls = void 0, this._loadMessage = void 0, this._notice = void 0, this._saving = !1, this._switching = !1, this._running = /* @__PURE__ */ new Set(), this._actionError = void 0, this._confirm = void 0;
  }
  connectedCallback() {
    super.connectedCallback(), Md().then((e) => {
      this._controls = e;
    });
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------------------------------------------------------
  shouldUpdate(e) {
    const t = super.shouldUpdate(e), r = this._climateObject(), n = r !== this._seenClimate;
    return this._seenClimate = r, t || n;
  }
  willUpdate(e) {
    super.willUpdate(e);
    const t = this.hass;
    if (t !== void 0) {
      if (this._target === void 0 || this._target !== this.thermostatId)
        this._start(this.thermostatId);
      else if (this._labelsLanguage !== t.language) {
        this._labelsLanguage = t.language;
        const r = this._request;
        mn(t).then((n) => {
          r === this._request && (this._labels = n);
        });
      }
    }
  }
  /** Read the settings of a target. The answer of an earlier target, that comes late, is ignored. */
  _start(e) {
    const t = this.hass;
    if (t === void 0)
      return;
    const r = ++this._request;
    this._target = e, this._labelsLanguage = t.language, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._loadMessage = void 0, this._notice = void 0, this._actionError = void 0, this._confirm = void 0, Promise.all([mu(t, e === "" ? void 0 : e), mn(t)]).then(
      ([n, s]) => {
        r === this._request && (this._labels = s, this._adopt(n), this._phase = "ready");
      },
      (n) => {
        r === this._request && (this._phase = gu(n) === "unauthorized" ? "unauthorized" : "error", this._loadMessage = pn(n));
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
    return this._state === void 0 ? {} : Su(this._state.values, this._draft);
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
    if (this._draft = { ...this._draft, [e.key]: $u(e, t) }, this._errors[e.key] !== void 0) {
      const { [e.key]: r, ...n } = this._errors;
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
    const r = this._request;
    this._saving = !0, this._notice = void 0;
    try {
      const n = await fu(e, this.thermostatId === "" ? void 0 : this.thermostatId, t);
      return r !== this._request ? "error" : n.saved === !0 ? (this._adopt(n), "success") : (this._errors = n.errors ?? {}, "error");
    } catch (n) {
      return r === this._request && (this._notice = this._failure(n)), "error";
    } finally {
      this._saving = !1;
    }
  }
  _failure(e) {
    const t = pn(e);
    return t === "" ? y("settings.operation_failed") : `${y("settings.operation_failed")} ${t}`;
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Scope
  // ---------------------------------------------------------------------------------------------------------------------------
  async _switchTo(e) {
    const t = this.hass;
    if (t === void 0 || this.thermostatId === "" || this._switching)
      return;
    const r = this._request;
    this._switching = !0, this._notice = void 0;
    try {
      const n = await _u(t, this.thermostatId, e);
      r === this._request && this._adopt(n);
    } catch (n) {
      r === this._request && (this._notice = this._failure(n));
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
    const t = this.hass, r = this._state?.climate_entity_id;
    if (t === void 0 || r === void 0 || this._running.has(e))
      return;
    const n = Iu[e];
    this._running = new Set(this._running).add(e), this._actionError = void 0;
    try {
      await t.callService(Au, n.service, { ...n.data, entity_id: r });
    } catch (s) {
      this._actionError = this._failure(s);
    } finally {
      const s = new Set(this._running);
      s.delete(e), this._running = s;
    }
  }
  _ask(e, t, r) {
    if (V("ha-dialog")) {
      this._confirm = { title: e, body: t, run: r };
      return;
    }
    window.confirm(t) && r();
  }
  // ---------------------------------------------------------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------------------------------------------------------
  render() {
    return g`<ha-card style=${ye} class=${this.narrow ? "narrow" : ""}>${this._renderBody()}${this._renderConfirm()}</ha-card>`;
  }
  _renderBody() {
    if (this.hass === void 0 || this._phase === "loading" || this._controls === void 0)
      return this._renderLoading();
    if (this._phase === "unauthorized")
      return g`<div class="card-content">${this._alert("warning", y("settings.unauthorized"))}</div>`;
    if (this._phase === "error" || this._state === void 0) {
      const e = this._loadMessage === void 0 || this._loadMessage === "" ? f : g` ${this._loadMessage}`;
      return g`<div class="card-content">${this._alert("error", g`${y("settings.unavailable")}${e}`)}</div>
        <div class="card-actions">${this._button(y("settings.retry"), this._retry, { className: "retry" })}</div>`;
    }
    return this._renderSettings(this._state);
  }
  _renderLoading() {
    const e = y("settings.loading"), t = V("ha-spinner") ? g`<ha-spinner size="small" aria-label=${e}></ha-spinner>` : V("ha-circular-progress") ? g`<ha-circular-progress indeterminate size="small" aria-label=${e}></ha-circular-progress>` : f;
    return g`<div class="card-content"><div class="progress" role="status">${t}<span>${e}</span></div></div>`;
  }
  _renderSettings(e) {
    const t = xu(e.fields), r = new Set(t.flatMap((n) => n.fields.filter((s) => !yn(s, this._draft)).map((s) => s.key)));
    return g`<div class="card-content">
        ${this._renderScope(e)} ${t.map((n) => this._renderSection(n))} ${this._renderGeneralErrors(e, r)}
        ${this._renderActions(e)}
        ${this._notice === void 0 ? f : g`<p class="inline-error" role="alert">${this._notice}</p>`}
        ${this._dirty ? g`<p class="saving-note">${y("settings.saving_note")}</p>` : f}
      </div>
      <div class="card-actions">${this._renderDiscard()} ${this._renderSave()}</div>`;
  }
  /** Where the settings come from, with the switch, for a thermostat; how many thermostats use them, for the defaults. */
  _renderScope(e) {
    if (this.thermostatId === "") {
      const n = e.thermostats_using_defaults;
      return n === void 0 ? f : g`<p class="used-by">${y("settings.used_by", { n })}</p>`;
    }
    const t = e.scope === "global", r = t ? this._button(y("settings.scope.customize"), this._customize, { className: "customize", disabled: this._busy }) : this._button(y("settings.scope.use_defaults"), this._useDefaults, { className: "use-defaults", disabled: this._busy, plain: !0 });
    return g`<div class="scope">
      ${this._alert("info", y(t ? "settings.scope.global" : "settings.scope.dedicated"))}
      <div class="scope-actions">${r}</div>
    </div>`;
  }
  _renderSection(e) {
    const t = e.fields.filter((a) => !yn(a, this._draft));
    if (t.length === 0)
      return f;
    const r = Object.hasOwn(fn, e.section) ? y(fn[e.section]) : e.section, n = g`<div class="fields">${t.map((a) => this._renderField(a))}</div>`;
    if (e.section !== vu)
      return g`<section class="section" data-section=${e.section}><h3>${r}</h3>${n}</section>`;
    const s = t.some((a) => this._errors[a.key] !== void 0);
    return V("ha-expansion-panel") ? g`<ha-expansion-panel class="advanced" data-section=${e.section} outlined .header=${r} .expanded=${s}>${n}</ha-expansion-panel>` : g`<details class="advanced" data-section=${e.section} ?open=${s}><summary>${r}</summary>${n}</details>`;
  }
  _renderField(e) {
    const t = this.hass;
    if (t === void 0)
      return g``;
    const r = this._draft[e.key], n = vn(this._labels, e), s = Tu(this._labels, e), a = this._readOnly || this._busy, o = this._errors[e.key], l = o === void 0 ? f : g`<div class="field-error" role="alert">${this._errorText(o)}</div>`;
    if (this._controls?.loaded === !0) {
      const c = Mu(e, t, (d) => bn(this._labels, e, d));
      return g`<div class="field" data-key=${e.key}>
        <ha-selector
          .hass=${t}
          .selector=${c}
          .value=${r ?? void 0}
          .label=${n}
          .helper=${s ?? ""}
          .disabled=${a}
          @value-changed=${(d) => this._onChange(e, d)}
        ></ha-selector>
        ${l}
      </div>`;
    }
    return g`<div class="field plain-field" data-key=${e.key}>${this._renderPlain(t, e, r, n, a)}${s === void 0 ? f : g`<span class="help">${s}</span>`}${l}</div>`;
  }
  /** The plain control of a field, for a Home Assistant that does not define `ha-selector`. */
  _renderPlain(e, t, r, n, s) {
    const a = `field-${t.key}`;
    switch (t.kind) {
      case "boolean":
        return g`<label><input type="checkbox" id=${a} .checked=${r === !0} ?disabled=${s} @change=${(o) => this._setValue(t, o.target.checked)} /> ${n}</label>`;
      case "number": {
        const o = Is(t, e);
        return g`<label for=${a}>${n}${o === void 0 ? f : g` (${o})`}</label>
          <input
            type="number"
            id=${a}
            min=${t.min === void 0 ? f : String(t.min)}
            max=${t.max === void 0 ? f : String(t.max)}
            step=${t.step === void 0 ? "any" : String(t.step)}
            .value=${r == null ? "" : String(r)}
            ?disabled=${s}
            @input=${(l) => this._setValue(t, l.target.value)}
          />`;
      }
      case "select":
        return g`<label for=${a}>${n}</label>
          <select id=${a} ?disabled=${s} @change=${(o) => this._setValue(t, o.target.value)}>
            ${(t.options ?? []).map((o) => g`<option value=${o} ?selected=${o === r}>${bn(this._labels, t, o)}</option>`)}
          </select>`;
      default:
        return g`<label for=${a}>${n}</label>
          <input type="text" id=${a} .value=${typeof r == "string" ? r : ""} ?disabled=${s} @change=${(o) => this._setValue(t, o.target.value.trim())} />`;
    }
  }
  /** The text of a code of error: the integration's own when it has one, then the catalog of the plugin, then the code. */
  _errorText(e) {
    const t = Eu(this._labels, e);
    return t !== void 0 ? t : Object.hasOwn(_n, e) ? y(_n[e]) : e;
  }
  /** The errors of a refused save that no visible field shows: a hidden field, or a rule about several of them. */
  _renderGeneralErrors(e, t) {
    const r = Object.entries(this._errors).filter(([n]) => !t.has(n));
    return r.length === 0 ? f : g`<div class="general-errors">
      ${r.map(([n, s]) => {
      const a = e.fields.find((l) => l.key === n), o = n === "base" ? "" : `${a === void 0 ? n : vn(this._labels, a)}: `;
      return this._alert("error", `${o}${this._errorText(s)}`);
    })}
    </div>`;
  }
  /** The actions on the thermostat: resume the learning when it is paused, calibrate, reset. */
  _renderActions(e) {
    if (this.thermostatId === "" || e.climate_entity_id === void 0)
      return f;
    const t = this._running, r = this._paused ? this._button(y("settings.action.resume"), () => {
      this._run("resume");
    }, { className: "resume", disabled: t.has("resume"), plain: !0 }) : f, n = this._button(
      y("settings.action.calibrate"),
      () => this._ask(y("settings.action.calibrate"), y("settings.action.calibrate_confirm"), () => this._run("calibrate")),
      { className: "calibrate", disabled: t.has("calibrate"), plain: !0 }
    ), s = this._button(
      y("settings.action.reset"),
      () => this._ask(y("settings.action.reset").replace(/…$/, ""), y("settings.action.reset_confirm"), () => this._run("reset")),
      { className: "reset", disabled: t.has("reset"), plain: !0, danger: !0 }
    );
    return g`<section class="actions-block">
      <h3>${y("settings.section.actions")}</h3>
      <div class="action-buttons">${r}${n}${s}</div>
      ${this._actionError === void 0 ? f : g`<p class="inline-error" role="alert">${this._actionError}</p>`}
    </section>`;
  }
  _renderDiscard() {
    const e = !this._dirty || this._busy;
    if (V("ha-button")) {
      const t = V("ha-svg-icon") ? g`<ha-svg-icon slot="start" .path=${Pu}></ha-svg-icon>` : f;
      return g`<ha-button class="discard" appearance="plain" .disabled=${e} @click=${this._discard}>${t}${y("settings.discard")}</ha-button>`;
    }
    return g`<button class="discard" ?disabled=${e} @click=${this._discard}>${y("settings.discard")}</button>`;
  }
  _renderSave() {
    const e = !this._dirty || this._busy || this._readOnly;
    return V("ha-progress-button") ? g`<ha-progress-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${y("settings.save")}</ha-progress-button>` : V("ha-button") ? g`<ha-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${y("settings.save")}</ha-button>` : g`<button class="save" ?disabled=${e} @click=${this._onSave}>${y("settings.save")}</button>`;
  }
  _button(e, t, r) {
    const n = r.disabled === !0;
    return V("ha-button") ? g`<ha-button
        class=${r.className}
        slot=${r.slot ?? f}
        appearance=${r.plain === !0 ? "plain" : "accent"}
        variant=${r.danger === !0 ? "danger" : "brand"}
        .disabled=${n}
        @click=${() => !n && t()}
        >${e}</ha-button
      >` : g`<button class=${r.className} slot=${r.slot ?? f} ?disabled=${n} @click=${() => !n && t()}>${e}</button>`;
  }
  _alert(e, t) {
    return V("ha-alert") ? g`<ha-alert alert-type=${e}>${t}</ha-alert>` : g`<div class="alert ${e}" role=${e === "error" ? "alert" : "status"}>${t}</div>`;
  }
  _renderConfirm() {
    const e = this._confirm;
    if (e === void 0)
      return f;
    const t = g`${this._button(y("settings.cancel"), this._cancelConfirm, { className: "cancel", plain: !0, slot: "secondaryAction" })}${this._button(y("settings.confirm"), this._acceptConfirm, { className: "confirm", slot: "primaryAction" })}`;
    return g`<ha-dialog .open=${!0} header-title=${e.title} .heading=${e.title} @closed=${this._cancelConfirm}>
      <p class="confirm-text">${e.body}</p>
      ${V("ha-dialog-footer") ? g`<ha-dialog-footer slot="footer">${t}</ha-dialog-footer>` : t}
    </ha-dialog>`;
  }
};
Ct.properties = {
  ...ne.properties,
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
}, Ct.styles = [
  Nt,
  ke`
      ha-card {
        display: block;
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
let Ti = Ct;
const Cu = "vtherm_smartpi", Du = "set_smartpi_learning", Dt = class Dt extends ne {
  constructor() {
    super(), this._resume = async () => {
      const e = this.hass, t = this.smartPiEntities.climate;
      if (!(e === void 0 || t === void 0 || this._resuming)) {
        this._resuming = !0, this._resumeError = void 0;
        try {
          await e.callService(Cu, Du, { learning_enabled: !0, entity_id: t });
        } catch (r) {
          const n = r instanceof Error && r.message !== "" ? ` ${r.message}` : "";
          this._resumeError = `${y("resume.error")}${n}`;
        } finally {
          this._resuming = !1;
        }
      }
    }, this._resuming = !1, this._resumeError = void 0;
  }
  render() {
    const e = this.hass, t = y("widget.status.title");
    if (e === void 0 || this.thermostatId === "")
      return g``;
    const r = this.diagnostics;
    return r === void 0 ? this.renderUnavailable(t) : g`<h2>${t}</h2>
      ${this._renderTrack(r)} ${this._renderProgress(r)} ${this._renderLine(r)}
      ${this._renderActivity(r)} ${this._renderCalibration(r)} ${this._renderWaiting(r)}`;
  }
  /** The three steps, the current one marked by an icon, a bold text and a border (never by color alone). */
  _renderTrack(e) {
    const t = e.step, r = t === "to confirm", n = r ? di.indexOf("ready") : di.indexOf(t);
    return g`<ol class="steps">
      ${di.map((s, a) => {
      const o = a === n, l = o && r, c = y(l ? "step.to_confirm" : qd[s]), d = l ? "mdi:alert-circle-outline" : a < n ? "mdi:check" : jd[s];
      return g`<li class="${o ? "current" : ""} ${l ? "warning" : ""}" aria-current=${o ? "step" : f}>
          <ha-icon icon=${d}></ha-icon><span>${c}</span>${o ? g`<span class="sr-only"> (${y("step.current")})</span>` : f}
        </li>`;
    })}
    </ol>`;
  }
  /** The progress of the step, or the pulses done during the measurement pulses. */
  _renderProgress(e) {
    const t = this.hass;
    if (t === void 0)
      return f;
    if (e.step === "discovery" && e.stage === Ts) {
      const r = X(e.pulsesDone, t, 0);
      return g`<div class="progress"><p>${y("pulses.done", { n: r === C ? C : r })}</p></div>`;
    }
    return e.progress === void 0 ? f : g`<div class="progress">
      ${this.renderBar(e.progress, y("progress.label"))}
      <p>${Ms(e.progress, t)}</p>
    </div>`;
  }
  /** One line that explains the step. */
  _renderLine(e) {
    const t = Jd(e.step, e.stage);
    return t !== void 0 ? g`<p class="line">${y(t)}</p>` : e.step === void 0 ? f : g`<p class="line note">${e.step}</p>`;
  }
  /** What SmartPI does now. An unknown code is shown as it is. */
  _renderActivity(e) {
    const t = He(Ud, e.activity), r = e.activity;
    return g`<h3>${y("label.right_now")}</h3>
      <div class="activity ${t === void 0 ? "unknown" : ""}">
        <ha-icon icon=${t?.icon ?? "mdi:help-circle-outline"}></ha-icon>
        <span>${t !== void 0 ? y(t.key) : r !== void 0 ? r : this.value(C)}</span>
      </div>`;
  }
  /**
   * The calibration, whenever one is under way. The activity names it only during a pulse step, so the state itself is read: between
   * two pulses nothing else says that a calibration goes on. An unknown step is shown as it is.
   */
  _renderCalibration(e) {
    const t = e.calibrationState;
    if (t === void 0 || t === Gd)
      return f;
    const r = e.calibrationAutomatic === void 0 ? y("calibration.indicator.unknown") : y(e.calibrationAutomatic ? "calibration.indicator.automatic" : "calibration.indicator.requested"), n = He(Wd, t);
    return g`<div class="calibration">
      <ha-icon icon="mdi:tune-vertical"></ha-icon><span>${r}: ${n === void 0 ? t : y(n)}</span>
    </div>`;
  }
  /** What the learning waits for, only when it waits for something. */
  _renderWaiting(e) {
    const t = e.waitingFor;
    if (t === void 0)
      return f;
    const r = He(Es, t), n = r?.tone === "warning";
    return g`<div class="waiting ${n ? "warning" : ""}">
      <h3>${y("label.waiting")}</h3>
      <div class="title">
        <ha-icon icon=${n ? "mdi:alert-outline" : "mdi:timer-sand"}></ha-icon>
        <span>${r === void 0 ? t : y(r.title)}</span>
      </div>
      ${r === void 0 ? f : g`<p class="hint">${y(r.hint)}</p>`} ${t === Zd ? this._renderResume() : f}
    </div>`;
  }
  /** The button that resumes a paused learning, with the error of a failed call. */
  _renderResume() {
    return this.smartPiEntities.climate === void 0 ? f : g`<button type="button" ?disabled=${this._resuming} @click=${this._resume}>${y("action.resume")}</button>
      ${this._resumeError === void 0 ? f : g`<p class="error" role="alert">${this._resumeError}</p>`}`;
  }
};
Dt.properties = {
  ...ne.properties,
  _resuming: { state: !0 },
  _resumeError: { state: !0 }
}, Dt.styles = [
  Nt,
  ke`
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
      .calibration {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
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
let Ei = Dt;
const _e = "vtherm_smartpi";
function Ft(i, e) {
  customElements.get(i) === void 0 && customElements.define(i, e);
}
Ft("vtherm-smartpi-status-widget", Ei);
Ft("vtherm-smartpi-heating-widget", ki);
Ft("vtherm-smartpi-settings", Ti);
Ft("vtherm-smartpi-analysis", $i);
Zc(Qd);
pd({
  id: _e,
  translations: At,
  contributions: {
    thermostat_config: [
      {
        id: `${_e}.tab.main`,
        title: "section.title",
        icon: "mdi:brain",
        // Its own heading at the end of the menu: these settings belong to the SmartPI integration, saved and applied by it, not to
        // the configuration of Versatile Thermostat.
        group: "menu.group",
        component: "vtherm-smartpi-settings",
        placement: { last: !0 },
        // The section writes by itself, through the commands of the integration: it draws its own Discard and Save.
        save_actions: "component",
        visible: ({ values: i }) => i.proportional_function === "smartpi"
      },
      {
        id: `${_e}.tab.analysis`,
        title: "analysis.title",
        icon: "mdi:chart-line",
        // Right under the overview of the thermostat, without a heading, as a second view of it.
        placement: { after: "core.page.thermostat_overview" },
        component: "vtherm-smartpi-analysis",
        // A read-only page: it has nothing to save, so the dashboard must not draw its save actions.
        save_actions: "component",
        visible: ({ hass: i, thermostatId: e, values: t }) => li(i, e, t)
      }
    ],
    general_config: [
      {
        id: `${_e}.general.main`,
        title: "section.defaults_title",
        icon: "mdi:brain",
        group: "menu.group",
        component: "vtherm-smartpi-settings",
        placement: { last: !0 },
        save_actions: "component"
      }
    ],
    thermostat_widget: [
      {
        id: `${_e}.widget.status`,
        component: "vtherm-smartpi-status-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: "core.widget.alerts" },
        visible: ({ hass: i, thermostatId: e, values: t }) => li(i, e, t)
      },
      {
        id: `${_e}.widget.heating`,
        component: "vtherm-smartpi-heating-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: `${_e}.widget.status` },
        visible: ({ hass: i, thermostatId: e, values: t }) => li(i, e, t)
      }
    ]
  }
});
export {
  _e as PLUGIN_ID
};
