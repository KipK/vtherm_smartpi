// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: f, getOwnPropertySymbols: p, getPrototypeOf: m } = Object, h = globalThis, g = h.trustedTypes, _ = g ? g.emptyScript : "", v = h.reactiveElementPolyfillSupport, y = (e, t) => e, b = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? _ : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, ee = (e, t) => !l(e, t), x = {
	attribute: !0,
	type: String,
	converter: b,
	reflect: !1,
	useDefault: !1,
	hasChanged: ee
};
Symbol.metadata ??= Symbol("metadata"), h.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var S = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = x) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? x;
	}
	static _$Ei() {
		if (this.hasOwnProperty(y("elementProperties"))) return;
		let e = m(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(y("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(y("properties"))) {
			let e = this.properties, t = [...f(e), ...p(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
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
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? b : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? b : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? ee)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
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
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
S.elementStyles = [], S.shadowRootOptions = { mode: "open" }, S[y("elementProperties")] = /* @__PURE__ */ new Map(), S[y("finalized")] = /* @__PURE__ */ new Map(), v?.({ ReactiveElement: S }), (h.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var C = globalThis, te = (e) => e, w = C.trustedTypes, ne = w ? w.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, re = "$lit$", T = `lit$${Math.random().toFixed(9).slice(2)}$`, ie = "?" + T, ae = `<${ie}>`, oe = document, se = () => oe.createComment(""), ce = (e) => e === null || typeof e != "object" && typeof e != "function", le = Array.isArray, ue = (e) => le(e) || typeof e?.[Symbol.iterator] == "function", de = "[ 	\n\f\r]", fe = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, pe = /-->/g, me = />/g, he = RegExp(`>|${de}(?:([^\\s"'>=/]+)(${de}*=${de}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), ge = /'/g, _e = /"/g, ve = /^(?:script|style|textarea|title)$/i, ye = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), E = ye(1), D = ye(2), be = Symbol.for("lit-noChange"), O = Symbol.for("lit-nothing"), xe = /* @__PURE__ */ new WeakMap(), Se = oe.createTreeWalker(oe, 129);
function Ce(e, t) {
	if (!le(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return ne === void 0 ? t : ne.createHTML(t);
}
var we = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = fe;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === fe ? c[1] === "!--" ? o = pe : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = he) : (ve.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = he) : o = me : o === he ? c[0] === ">" ? (o = i ?? fe, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? he : c[3] === "\"" ? _e : ge) : o === _e || o === ge ? o = he : o === pe || o === me ? o = fe : (o = he, i = void 0);
		let d = o === he && e[t + 1].startsWith("/>") ? " " : "";
		a += o === fe ? n + ae : l >= 0 ? (r.push(s), n.slice(0, l) + re + n.slice(l) + T + d) : n + T + (l === -2 ? t : d);
	}
	return [Ce(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Te = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = we(t, n);
		if (this.el = e.createElement(l, r), Se.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = Se.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(re)) {
					let t = u[o++], n = i.getAttribute(e).split(T), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Ae : r[1] === "?" ? je : r[1] === "@" ? Me : ke
					}), i.removeAttribute(e);
				} else e.startsWith(T) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (ve.test(i.tagName)) {
					let e = i.textContent.split(T), t = e.length - 1;
					if (t > 0) {
						i.textContent = w ? w.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], se()), Se.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], se());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === ie) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(T, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += T.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = oe.createElement("template");
		return n.innerHTML = e, n;
	}
};
function Ee(e, t, n = e, r) {
	if (t === be) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = ce(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = Ee(e, i._$AS(e, t.values), i, r)), t;
}
var De = class {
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
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? oe).importNode(t, !0);
		Se.currentNode = r;
		let i = Se.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Oe(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Ne(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = Se.nextNode(), a++);
		}
		return Se.currentNode = oe, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Oe = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = O, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = Ee(this, e, t), ce(e) ? e === O || e == null || e === "" ? (this._$AH !== O && this._$AR(), this._$AH = O) : e !== this._$AH && e !== be && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ue(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== O && ce(this._$AH) ? this._$AA.nextSibling.data = e : this.T(oe.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Te.createElement(Ce(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new De(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = xe.get(e.strings);
		return t === void 0 && xe.set(e.strings, t = new Te(e)), t;
	}
	k(t) {
		le(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(se()), this.O(se()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = te(e).nextSibling;
			te(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, ke = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = O, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = O;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = Ee(this, e, t, 0), a = !ce(e) || e !== this._$AH && e !== be, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = Ee(this, r[n + o], t, o), s === be && (s = this._$AH[o]), a ||= !ce(s) || s !== this._$AH[o], s === O ? e = O : e !== O && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === O ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Ae = class extends ke {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === O ? void 0 : e;
	}
}, je = class extends ke {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== O);
	}
}, Me = class extends ke {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = Ee(this, e, t, 0) ?? O) === be) return;
		let n = this._$AH, r = e === O && n !== O || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== O && (n === O || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Ne = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		Ee(this, e);
	}
};
(0, C.litHtmlPolyfillSupport)?.(Te, Oe), (C.litHtmlVersions ??= []).push("3.3.3");
var Pe = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Oe(t.insertBefore(se(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Fe = globalThis, Ie = class extends S {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Pe(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return be;
	}
};
Ie._$litElement$ = !0, Ie.finalized = !0, Fe.litElementHydrateSupport?.({ LitElement: Ie }), (0, Fe.litElementPolyfillSupport)?.({ LitElement: Ie }), (Fe.litElementVersions ??= []).push("4.2.2");
// node_modules/@lit/reactive-element/decorators/property.js
var Le = {
	attribute: !0,
	type: String,
	converter: b,
	reflect: !1,
	hasChanged: ee
}, Re = (e = Le, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function k(e) {
	return (t, n) => typeof n == "object" ? Re(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
// node_modules/@lit/reactive-element/decorators/state.js
function A(e) {
	return k({
		...e,
		state: !0,
		attribute: !1
	});
}
// node_modules/@kipk/load-ha-components/dist/load-ha-components.js
var ze = 1e4, Be = class extends Error {
	result;
	cause;
	constructor(e, t) {
		super(e.missing.length > 0 ? `Unable to load Home Assistant components: ${e.missing.join(", ")}` : "Unable to load Home Assistant components"), this.name = "HaComponentsLoadError", this.result = Ke(e), this.cause = t;
	}
}, Ve = [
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
], He = {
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
}, Ue = [
	"config-automation",
	"history",
	"config-general",
	"config-labels",
	"media-browser"
], We = /* @__PURE__ */ new Map(), Ge;
function Ke(e) {
	return {
		requested: [...e.requested],
		alreadyDefined: [...e.alreadyDefined],
		loaded: [...e.loaded],
		missing: [...e.missing],
		attemptedStrategies: [...e.attemptedStrategies]
	};
}
function qe(e) {
	let t = e ?? Ve, n = /* @__PURE__ */ new Set();
	for (let e of t) {
		let t = e.trim();
		t && n.add(t);
	}
	return [...n];
}
function Je(e) {
	return typeof e == "number" && Number.isFinite(e) && e > 0 ? e : ze;
}
function Ye(e) {
	return e === "card" ? "card" : "targeted";
}
function j(e, t) {
	let n = Error(e);
	return t !== void 0 && (n.cause = t), n;
}
function Xe(e, t, n) {
	let r, i = Promise.resolve(e).catch((e) => {
		throw j(`Failed while ${n}`, e);
	}), a = new Promise((e, i) => {
		r = setTimeout(() => {
			i(j(`Timed out while ${n}`));
		}, t);
	});
	return Promise.race([i, a]).finally(() => {
		r !== void 0 && clearTimeout(r);
	});
}
function Ze() {
	return typeof window < "u" && typeof document < "u" && Qe();
}
function Qe() {
	return typeof customElements < "u" && customElements !== null && typeof customElements.get == "function" && typeof customElements.whenDefined == "function";
}
function $e(e) {
	return customElements.get(e) !== void 0;
}
function et(e) {
	return He[e] ?? ["config-automation"];
}
function tt(e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of e) for (let e of et(n)) t.add(e);
	return [...t];
}
function nt(e, t, n) {
	let r = e?.routes?.[t]?.load;
	if (typeof r != "function") throw j(`No load() route for ${t} in ${n}`);
	return r;
}
async function rt(e, t, n) {
	if (!Ze()) throw j("A DOM environment is required to load Home Assistant components");
	await Xe(customElements.whenDefined("partial-panel-resolver"), n, "waiting for partial-panel-resolver");
	let r = document.createElement("partial-panel-resolver");
	if (!r) throw j("Failed to create partial-panel-resolver");
	let i = { [t]: {
		url_path: t,
		component_name: e
	} }, a;
	if (typeof r._getRoutes == "function") a = r._getRoutes(i);
	else if (typeof r._updateRoutes == "function") {
		r.hass = { panels: i };
		let e = r._updateRoutes();
		typeof e == "object" && e && "then" in e && typeof e.then == "function" && Promise.resolve(e).catch(() => void 0), a = r.routerOptions;
	} else throw j("partial-panel-resolver exposes neither _getRoutes() nor _updateRoutes()");
	await Xe(nt(a, t, "partial-panel-resolver").call(a?.routes?.[t]), n, `loading ${e} panel`);
}
function it(e) {
	if (Ge) return Ge;
	let t;
	return t = (async () => {
		await rt("config", "tmp", e), await Xe(customElements.whenDefined("ha-panel-config"), e, "waiting for ha-panel-config");
		let t = document.createElement("ha-panel-config");
		if (!t) throw j("Failed to create ha-panel-config");
		if (!t.routerOptions?.routes) throw j("ha-panel-config exposes no routes");
		return t.routerOptions;
	})().catch((e) => {
		throw Ge === t && (Ge = void 0), e;
	}), Ge = t, t;
}
async function at(e, t) {
	let n = await it(t);
	await Xe(nt(n, e, "ha-panel-config").call(n.routes?.[e]), t, `loading ${e} route`);
}
function ot(e) {
	return rt("history", "history", e);
}
function st(e) {
	return rt("media-browser", "media-browser", e);
}
var ct = {
	"config-automation": (e) => at("automation", e),
	history: ot,
	"config-general": (e) => at("general", e),
	"config-labels": (e) => at("labels", e),
	"media-browser": st
};
function lt(e, t) {
	let n = We.get(e);
	if (n) return n;
	let r;
	return r = ct[e](t).catch((t) => {
		throw We.get(e) === r && We.delete(e), t;
	}), We.set(e, r), r;
}
function ut(e, t, n) {
	let r = e.filter((e) => !$e(e)), i = new Set(t);
	return {
		requested: [...e],
		alreadyDefined: [...t],
		loaded: e.filter((e) => !i.has(e) && !r.includes(e)),
		missing: r,
		attemptedStrategies: [...n]
	};
}
function dt(e, t, n) {
	for (let [r, i] of t) (n === "card" || e.some((e) => et(e).includes(r))) && We.get(r) === i && We.delete(r);
}
async function ft(e, t) {
	let n = qe(e), r = [], i = Qe() ? n.filter($e) : [];
	if (i.length === n.length) return ut(n, i, r);
	if (!Ze()) {
		let e = new Set(i);
		throw new Be({
			requested: [...n],
			alreadyDefined: [...i],
			loaded: [],
			missing: n.filter((t) => !e.has(t)),
			attemptedStrategies: r
		}, j("A DOM environment is required to load Home Assistant components"));
	}
	let a = Je(t?.timeoutMs), o = Ye(t?.discovery), s = /* @__PURE__ */ new Map(), c;
	try {
		for (let e of tt(n.filter((e) => !i.includes(e)))) {
			if (!n.filter((e) => !$e(e)).some((t) => et(t).includes(e))) continue;
			r.push(e);
			let t = lt(e, a);
			s.set(e, t), await t;
		}
		if (o === "card") for (let e of Ue) {
			if (s.has(e)) continue;
			if (n.every($e)) break;
			r.push(e);
			let t = lt(e, a);
			s.set(e, t), await t;
		}
	} catch (e) {
		c = e;
	}
	let l = ut(n, i, r);
	if (c !== void 0 || l.missing.length > 0) throw dt(l.missing, s, o), new Be(l, c);
	return l;
}
// node_modules/@kipk/ha-better-history/dist/all.js
var pt = /* @__PURE__ */ new Set(["unknown", "unavailable"]);
function mt(e) {
	return e == null || typeof e == "string" && pt.has(e);
}
function ht(e) {
	if (!(mt(e) || typeof e != "string" || e.trim() === "")) return e;
}
function gt(e) {
	if (mt(e)) return;
	if (typeof e == "number") return Number.isFinite(e) ? e : void 0;
	if (typeof e != "string" || e.trim() === "") return;
	let t = Number(e);
	return Number.isFinite(t) ? t : void 0;
}
function _t(e) {
	return typeof e == "number" && Number.isFinite(e) && e !== 0 && e !== 1 ? e : void 0;
}
function M() {
	return typeof performance < "u" ? performance.now() : Date.now();
}
function N(e, t, n) {
	e && console.debug("[ha-better-history][perf]", t, n);
}
async function vt(e, t = {}) {
	let n = Math.max(1, Math.floor(t.concurrency ?? 1)), r = [], i = 0, a = 0, o = 0, s = (n, r) => {
		t.onEvent?.({
			event: n,
			taskId: r,
			queuedCount: Math.max(e.length - i, 0),
			activeCount: a,
			completedCount: o
		});
	};
	s("queue.start");
	async function c() {
		for (; i < e.length;) {
			if (t.isCancelled?.()) {
				s("queue.cancelled");
				return;
			}
			let n = e[i++];
			a += 1, s("queue.task_start", n.id);
			try {
				let e = typeof performance < "u" ? performance.now() : Date.now(), i = {
					task: n,
					value: await n.run(),
					durationMs: (typeof performance < "u" ? performance.now() : Date.now()) - e
				};
				r.push(i), o += 1, s("queue.task_complete", n.id), await t.onResult?.(i);
			} finally {
				--a;
			}
		}
	}
	return await Promise.all(Array.from({ length: Math.min(n, e.length) }, () => c())), r;
}
function yt(e) {
	return e.map((e) => {
		let t = _t(e.multiplier);
		return JSON.stringify(t === void 0 ? [e.id, e.valueType] : [
			e.id,
			e.valueType,
			t
		]);
	}).sort().join(",");
}
var bt = 6e4, xt = 3, St = 350, Ct = 216e5, wt = 36e5, Tt = 432e5, Et = 2500, Dt = 8e3, Ot = 15e3, kt = 300, At = 700, jt = 1100, Mt = 80;
function Nt(e) {
	if (e.length <= 2) return e;
	let t = [e[0]];
	for (let n = 1; n < e.length - 1; n++) {
		let r = e[n], i = e[n - 1], a = e[n + 1];
		(r.value !== i.value || a.value !== r.value) && t.push(r);
	}
	return t.push(e[e.length - 1]), t;
}
var Pt = class extends Error {
	constructor(e) {
		super(`History chunk timed out after ${e}ms`), this.name = "HistoryChunkTimeoutError";
	}
};
function Ft(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function It(e, t) {
	return t.reduce((e, t) => Ft(e) ? e[t] : void 0, e);
}
function Lt(e) {
	return e[e.length - 1] ?? "";
}
function Rt(e) {
	return e instanceof Error ? e.message : String(e);
}
function zt(e) {
	if (!Ft(e)) return;
	let t = e.status ?? e.statusCode ?? e.status_code;
	return typeof t == "number" ? t : void 0;
}
function Bt(e) {
	if (!Ft(e)) return "";
	let t = e.code;
	return typeof t == "string" ? t.toLowerCase() : "";
}
function Vt(e) {
	if (e instanceof Pt) return !0;
	let t = zt(e);
	if (t !== void 0) return t === 408 || t === 429 || t >= 500;
	let n = Rt(e).toLowerCase(), r = `${Bt(e)} ${n}`;
	return r.includes("timeout") || r.includes("timed out") || r.includes("network") || r.includes("failed to fetch") || r.includes("connection") || r.includes("temporarily unavailable") || r.includes("unavailable") || r.includes("aborted");
}
function Ht(e, t) {
	let n = Math.floor(Math.random() * Math.max(1, t));
	return t * 2 ** Math.max(0, e - 1) + n;
}
function Ut(e) {
	return new Promise((t) => setTimeout(t, e));
}
function Wt(e = 80) {
	let t = globalThis.requestIdleCallback;
	return t ? new Promise((n) => t(() => n(), { timeout: e })) : new Promise((e) => {
		typeof requestAnimationFrame == "function" ? requestAnimationFrame(() => e()) : setTimeout(e, 0);
	});
}
async function Gt(e, t) {
	let n;
	try {
		return await Promise.race([e, new Promise((e, r) => {
			n = setTimeout(() => r(new Pt(t)), t);
		})]);
	} finally {
		n !== void 0 && clearTimeout(n);
	}
}
function Kt(e) {
	if (typeof e == "number" && Number.isFinite(e)) return "number";
	if (typeof e == "boolean") return "boolean";
	if (typeof e == "string" && e !== "") return "string";
}
function qt(e) {
	let t = Number(e.state), n = e.attributes.unit_of_measurement, r = e.attributes.state_class, i = typeof r == "string" && r.trim() !== "" || typeof n == "string" && n.trim() !== "", a = mt(e.state) && i ? "number" : Kt(Number.isFinite(t) ? t : e.state);
	if (a) return {
		id: `state:${e.entity_id}`,
		kind: "entity_state",
		entityId: e.entity_id,
		label: e.attributes.friendly_name && typeof e.attributes.friendly_name == "string" ? e.attributes.friendly_name : e.entity_id,
		valueType: a,
		unit: a === "number" && typeof n == "string" && n !== "" ? n : void 0
	};
}
function Jt(e, t, n) {
	let r = It(e.attributes, t), i = Kt(typeof r == "string" && Number.isFinite(Number(r)) ? Number(r) : r);
	if (i) return {
		id: `attr:${e.entity_id}:${t.join(".")}`,
		kind: "entity_attribute",
		entityId: e.entity_id,
		label: n ?? Lt(t),
		path: t,
		valueType: i
	};
}
function Yt(e, t, n = 1) {
	if (t === "number") {
		let t = gt(e), r = t === void 0 ? void 0 : t * n;
		return r !== void 0 && Number.isFinite(r) ? r : null;
	}
	return t === "boolean" ? typeof e == "boolean" ? e : null : ht(e) ?? null;
}
function Xt(e, t) {
	let n = _t(t.multiplier);
	if (t.kind === "entity_state") return Yt(e.state ?? e.s, t.valueType, n);
	let r = e.attributes ?? e.a;
	return Ft(r) ? Yt(It(r, t.path ?? []), t.valueType, n) : void 0;
}
function Zt(e) {
	if (e === null) return;
	let t = Number(e);
	return Number.isFinite(t) ? t : void 0;
}
function Qt(e) {
	let t = e.findIndex((e) => e.value !== null);
	return t === 0 || e.length === 0 ? e : t === -1 ? [] : e.slice(t);
}
function $t(e) {
	if (typeof e.lu == "number") return e.lu * 1e3;
	let t = e.last_updated ?? e.last_changed;
	return t ? Date.parse(t) : NaN;
}
function en(e, t, n) {
	if (e.length === 0) return e;
	let r = t.getTime(), i = Math.min(n.getTime(), Date.now()), a = [...e].sort((e, t) => e.time - t.time), o = a[0], s = a[a.length - 1];
	return [
		...o.time > r && o.value !== null ? [{
			time: r,
			value: o.value
		}] : [],
		...a,
		...s.time < i && s.value !== null ? [{
			time: i,
			value: s.value
		}] : []
	];
}
function tn(e, t) {
	let n = /* @__PURE__ */ new Map();
	if (Array.isArray(e)) return e.forEach((e, r) => {
		let i = e[0]?.entity_id ?? t[r];
		i && n.set(i, e);
	}), n;
	for (let [t, r] of Object.entries(e)) Array.isArray(r) && n.set(t, r);
	return n;
}
function nn(e, t, n = Date.now()) {
	let r = e.states[t.entityId];
	if (!r) return;
	let i = {
		entity_id: r.entity_id,
		state: r.state,
		last_changed: r.last_changed,
		last_updated: r.last_updated,
		attributes: r.attributes
	}, a = Xt(i, t), o = $t(i), s = Number.isFinite(o) ? o : n;
	return a === void 0 || !Number.isFinite(s) ? void 0 : {
		time: s,
		value: a
	};
}
function rn(e, t, n, r) {
	let i = nn(e, t, n.getTime());
	return !i || i.value === null ? [] : [{
		time: n.getTime(),
		value: i.value
	}, {
		time: Math.min(r.getTime(), Date.now()),
		value: i.value
	}];
}
var an = class {
	constructor() {
		this._entities = /* @__PURE__ */ new Map();
	}
	hasStates(e) {
		return (this._entities.get(e)?.states.length ?? 0) > 0;
	}
	hasFullStates(e) {
		let t = this._entities.get(e);
		return t !== void 0 && t.fullCoverage.length > 0 && t.states.length > 0;
	}
	hasCoverage(e, t, n, r) {
		let i = this._entities.get(e);
		return i ? sn(r === "full" ? i.fullCoverage : [...i.stateCoverage, ...i.fullCoverage], t.getTime(), n.getTime()) : !1;
	}
	missingIntervals(e, t, n, r) {
		let i = this._entities.get(e);
		return ln(i ? r === "full" ? i.fullCoverage : [...i.stateCoverage, ...i.fullCoverage] : [], t.getTime(), n.getTime()).map((e) => ({
			start: new Date(e.startTime),
			end: new Date(e.endTime)
		}));
	}
	integrate(e, t, n, r, i) {
		let a = this._entities.get(e) ?? {
			states: [],
			stateCoverage: [],
			fullCoverage: []
		};
		a.states = un([...a.states, ...t]), a.stateCoverage = on([...a.stateCoverage, {
			startTime: n.getTime(),
			endTime: r.getTime()
		}]), i === "full" && (a.fullCoverage = on([...a.fullCoverage, {
			startTime: n.getTime(),
			endTime: r.getTime()
		}])), this._entities.set(e, a);
	}
	buildSeries(e, t, n, r) {
		let i = e.kind === "entity_attribute" ? "full" : "state", a = this.coverageEnd(e.entityId, n, r, i);
		return hn(e, this._entities.get(e.entityId)?.states ?? [], t, n, new Date(a));
	}
	coverageEnd(e, t, n, r) {
		let i = this._entities.get(e);
		return i ? cn(r === "full" ? i.fullCoverage : [...i.stateCoverage, ...i.fullCoverage], t.getTime(), n.getTime()) : n.getTime();
	}
};
function on(e) {
	let t = e.filter((e) => e.endTime > e.startTime).sort((e, t) => e.startTime - t.startTime), n = [];
	for (let e of t) {
		let t = n[n.length - 1];
		t && e.startTime <= t.endTime + 1 ? t.endTime = Math.max(t.endTime, e.endTime) : n.push({ ...e });
	}
	return n;
}
function sn(e, t, n) {
	return cn(e, t, n) >= n - 1;
}
function cn(e, t, n) {
	if (n <= t) return n;
	let r = t;
	for (let t of on(e)) if (!(t.endTime < r)) {
		if (t.startTime > r + 1) break;
		if (r = Math.max(r, t.endTime), r >= n - 1) return n;
	}
	return r;
}
function ln(e, t, n) {
	if (n <= t) return [];
	let r = [], i = t;
	for (let t of on(e)) if (!(t.endTime <= i) && (t.startTime > i + 1 && r.push({
		startTime: i,
		endTime: Math.min(t.startTime, n)
	}), i = Math.max(i, t.endTime), i >= n)) break;
	return i < n && r.push({
		startTime: i,
		endTime: n
	}), r;
}
function un(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = $t(n);
		Number.isFinite(e) && t.set(e, n);
	}
	return [...t.entries()].sort(([e], [t]) => e - t).map(([, e]) => e);
}
function dn(e, t) {
	let n = t.normalizeDurationMs + t.mergeDurationMs + t.buildDurationMs, r = t.stateCount >= Ot || t.requestDurationMs >= jt, i = r || t.stateCount >= Dt || t.requestDurationMs >= At || n >= Mt, a = t.stateCount <= Et && t.requestDurationMs <= kt && n <= Mt / 2;
	return i && e > wt ? {
		nextChunkMs: Math.max(wt, Math.floor(e / (r ? 4 : 2))),
		reason: "decrease"
	} : a && e < Tt ? {
		nextChunkMs: Math.min(Tt, e * 2),
		reason: "increase"
	} : {
		nextChunkMs: e,
		reason: "keep"
	};
}
async function fn(e, t, n, r, i, a, o) {
	if (e.callWS) return e.callWS({
		type: "history/history_during_period",
		start_time: n.toISOString(),
		end_time: r.toISOString(),
		entity_ids: t,
		minimal_response: i,
		no_attributes: a,
		significant_changes_only: o
	});
	let s = new URLSearchParams({
		filter_entity_id: t.join(","),
		end_time: r.toISOString()
	});
	return i && s.set("minimal_response", "1"), a && s.set("no_attributes", "1"), o && s.set("significant_changes_only", "1"), e.callApi("GET", `history/period/${encodeURIComponent(n.toISOString())}?${s.toString()}`);
}
async function pn(e, t) {
	let n = 1;
	for (;;) {
		if (t.isCancelled?.()) throw Error("History request cancelled");
		let r = t.onPerformance ? M() : 0;
		try {
			t.onPerformance?.({
				event: "history.chunk_attempt",
				details: {
					taskId: t.taskId,
					attempt: n,
					maxAttempts: t.maxAttempts,
					timeoutMs: t.timeoutMs
				}
			});
			let i = await Gt(e(), t.timeoutMs);
			return t.onPerformance?.({
				event: "history.chunk_success",
				details: {
					taskId: t.taskId,
					attempt: n,
					durationMs: Math.round(M() - r)
				}
			}), i;
		} catch (e) {
			let i = Vt(e), a = i && n < t.maxAttempts && !t.isCancelled?.();
			if (t.onPerformance?.({
				event: a ? "history.chunk_retry" : "history.chunk_error",
				details: {
					taskId: t.taskId,
					attempt: n,
					maxAttempts: t.maxAttempts,
					retryable: i,
					error: Rt(e),
					durationMs: Math.round(M() - r)
				}
			}), !a) throw e;
			await Ut(Ht(n, t.retryBaseDelayMs)), n += 1;
		}
	}
}
async function mn(e, t, n, r, i, a, o = {}) {
	if (!e.callWS && !e.callApi) throw Error("Home Assistant history API is unavailable");
	let s = [...new Set(t.map((e) => e.entityId))], c = new Set(t.filter((e) => e.kind === "entity_state").map((e) => e.entityId)), l = new Set(t.filter((e) => e.kind === "entity_attribute").map((e) => e.entityId)), u = s.filter((e) => c.has(e)), d = s.filter((e) => l.has(e)), f = o.accumulator ?? new an(), p = [], m = Math.max(1, Math.floor(o.chunkTimeoutMs ?? bt)), h = Math.max(1, Math.floor(o.maxChunkAttempts ?? xt)), g = Math.max(0, Math.floor(o.chunkRetryBaseDelayMs ?? St)), _ = (e, t) => pn(t, {
		taskId: e,
		timeoutMs: m,
		maxAttempts: h,
		retryBaseDelayMs: g,
		isCancelled: o.isCancelled,
		onPerformance: a
	}), v = /* @__PURE__ */ new Map(), y = (e, t, n, r, i, a, o) => {
		let s = [
			r,
			t.toISOString(),
			n.toISOString(),
			i ? "minimal" : "full",
			a ? "noattr" : "attrs",
			o ? "significant" : "all"
		].join("|"), c = v.get(s);
		c ? c.entityIds.push(e) : v.set(s, {
			entityIds: [e],
			start: t,
			end: n,
			coverageKind: r,
			minimalResponse: i,
			noAttributes: a,
			significantChangesOnly: o
		});
	}, b = [];
	for (let e of u) for (let t of f.missingIntervals(e, n, r, "state")) y(e, t.start, t.end, "state", !0, !0, !0);
	for (let e of d) for (let t of f.missingIntervals(e, n, r, "full")) b.push({
		entityId: e,
		start: t.start,
		end: t.end
	});
	let ee = b.reduce((e, t) => {
		let n = t.end.getTime() - t.start.getTime();
		return e + Math.max(1, Math.ceil(n / Ct));
	}, 0), x = v.size + ee, S = 0, C = /* @__PURE__ */ new Set(), te = async (s, c, l) => {
		let u = S;
		if (S += 1, o.isCancelled?.()) return {
			stateCount: 0,
			requestDurationMs: Math.round(l),
			normalizeDurationMs: 0,
			mergeDurationMs: 0,
			buildDurationMs: 0
		};
		await Wt();
		let d = M(), p = tn(c, s.entityIds), m = M() - d, h = [...p.values()].reduce((e, t) => e + t.length, 0);
		a?.({
			event: "history.batch",
			details: {
				batchIndex: u,
				batchCount: x,
				entityCount: s.entityIds.length,
				stateCount: h,
				requestDurationMs: Math.round(l),
				normalizeDurationMs: Math.round(m)
			}
		});
		let g = M(), _ = /* @__PURE__ */ new Set();
		for (let [e, t] of p) f.integrate(e, t, s.start, s.end, s.coverageKind), _.add(e), C.add(e);
		let v = M() - g;
		a?.({
			event: "history.merge",
			details: {
				batchIndex: u,
				entityCount: s.entityIds.length,
				stateCount: h,
				mergeDurationMs: Math.round(v)
			}
		});
		let y = 0;
		if (i) {
			await Wt();
			let o = M(), c = /* @__PURE__ */ new Set();
			for (let i of t) ((s.coverageKind === "full" ? i.kind === "entity_attribute" : i.kind === "entity_state") && _.has(i.entityId) || !w.has(i.id)) && (i.kind === "entity_attribute" ? f.hasFullStates(i.entityId) : f.hasStates(i.entityId)) && (w.set(i.id, f.buildSeries(i, e, n, r)), c.add(i.id));
			let l = t.map((e) => w.get(e.id)).filter((e) => e !== void 0);
			y = M() - o, a?.({
				event: "history.progress_series",
				details: {
					batchIndex: u,
					seriesCount: l.length,
					pointCount: l.reduce((e, t) => e + t.points.length, 0),
					buildDurationMs: Math.round(y)
				}
			}), i(l, [...c]), await Wt(120);
		}
		return {
			stateCount: h,
			requestDurationMs: Math.round(l),
			normalizeDurationMs: Math.round(m),
			mergeDurationMs: Math.round(v),
			buildDurationMs: Math.round(y)
		};
	};
	for (let t of v.values()) {
		let n = t.coverageKind === "full" ? "attr" : "state", r = [...new Set(t.entityIds)], i = `${n}:${r.join(",")}:${t.start.toISOString()}:${t.end.toISOString()}`;
		p.push({
			id: i,
			entityIds: r,
			start: t.start,
			end: t.end,
			coverageKind: t.coverageKind,
			run: () => _(i, () => fn(e, r, t.start, t.end, t.minimalResponse, t.noAttributes, t.significantChangesOnly))
		});
	}
	a?.({
		event: "history.start",
		details: {
			sourceCount: t.length,
			entityCount: s.length,
			batchCount: x,
			attributeChunkHours: Ct / 36e5,
			minAttributeChunkHours: wt / 36e5,
			maxAttributeChunkHours: Tt / 36e5,
			adaptiveAttributeChunks: b.length > 0,
			cachedSourceCount: t.filter((e) => f.hasCoverage(e.entityId, n, r, e.kind === "entity_attribute" ? "full" : "state")).length,
			chunkTimeoutMs: m,
			maxChunkAttempts: h,
			rangeHours: Math.round((r.getTime() - n.getTime()) / 36e3) / 100
		}
	});
	let w = /* @__PURE__ */ new Map();
	for (let i of t) (i.kind === "entity_attribute" ? f.hasFullStates(i.entityId) : f.hasStates(i.entityId)) && w.set(i.id, f.buildSeries(i, e, n, r));
	await vt(p, {
		concurrency: o.concurrency ?? 1,
		isCancelled: o.isCancelled,
		onEvent: (e) => {
			a?.({
				event: `history.${e.event}`,
				details: {
					taskId: e.taskId,
					queuedCount: e.queuedCount,
					activeCount: e.activeCount,
					completedCount: e.completedCount
				}
			});
		},
		onResult: async ({ task: e, value: t, durationMs: n }) => {
			await te(e, t, n);
		}
	});
	let ne = 0;
	for (let t of b) {
		let n = Ct;
		for (let r = t.start.getTime(); r < t.end.getTime() && !o.isCancelled?.();) {
			let i = new Date(r), o = new Date(Math.min(r + n, t.end.getTime())), s = o.getTime() - i.getTime(), c = `attr:${t.entityId}:${i.toISOString()}:${o.toISOString()}`;
			a?.({
				event: "history.queue.task_start",
				details: {
					taskId: c,
					queuedCount: void 0,
					activeCount: 1,
					completedCount: ne
				}
			});
			let l = M(), u = await _(c, () => fn(e, [t.entityId], i, o, !1, !1, !1)), d = M() - l;
			ne += 1, a?.({
				event: "history.queue.task_complete",
				details: {
					taskId: c,
					queuedCount: void 0,
					activeCount: 0,
					completedCount: ne
				}
			});
			let f = await te({
				id: c,
				entityIds: [t.entityId],
				start: i,
				end: o,
				coverageKind: "full"
			}, u, d), p = dn(n, f);
			a?.({
				event: "history.adaptive_chunk",
				details: {
					taskId: c,
					entityId: t.entityId,
					chunkHours: Math.round(s / 36e3) / 100,
					nextChunkHours: Math.round(p.nextChunkMs / 36e3) / 100,
					stateCount: f.stateCount,
					requestDurationMs: f.requestDurationMs,
					processingDurationMs: f.normalizeDurationMs + f.mergeDurationMs + f.buildDurationMs,
					reason: p.reason
				}
			}), n = p.nextChunkMs, r = o.getTime();
		}
	}
	let re = a ? M() : 0, T = t.map((t) => {
		let i = w.get(t.id);
		return i && !C.has(t.entityId) ? i : f.buildSeries(t, e, n, r);
	}), ie = a ? M() - re : 0;
	return a?.({
		event: "history.final_series",
		details: {
			seriesCount: T.length,
			pointCount: T.reduce((e, t) => e + t.points.length, 0),
			buildDurationMs: Math.round(ie)
		}
	}), T;
}
function hn(e, t, n, r, i) {
	let a = [];
	for (let n of t) {
		let t = Xt(n, e), r = $t(n);
		t !== void 0 && Number.isFinite(r) && (t !== null || a[a.length - 1]?.value !== null) && a.push({
			time: r,
			value: t
		});
	}
	return {
		source: e,
		points: Nt(Qt(a.length > 0 ? en(a, r, i) : rn(n, e, r, i)))
	};
}
var gn = 6e4, _n = 48;
function vn(e) {
	requestAnimationFrame(() => requestAnimationFrame(e));
}
function yn(e) {
	return e instanceof Error ? e.message : String(e);
}
function bn(e) {
	return `${e.kind === "entity_attribute" ? "full" : "state"}:${e.entityId}`;
}
function xn(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n++) {
		let r = e[n], i = t[n];
		if (r.source.id !== i.source.id || r.source.valueType !== i.source.valueType || r.points.length !== i.points.length) return !1;
		for (let e = 0; e < r.points.length; e++) {
			let t = r.points[e], n = i.points[e];
			if (t.time !== n.time || t.value !== n.value) return !1;
		}
	}
	return !0;
}
function Sn(e, t) {
	if (t.value === null && !Cn(e, t.time)) return e;
	let n = e.findIndex((e) => e.time === t.time);
	if (n !== -1) {
		if (e[n].value === t.value) return e;
		let r = [...e];
		return r[n] = t, r;
	}
	let r = -1;
	for (let n = e.length - 1; n >= 0; n--) if (e[n].time < t.time) {
		r = n;
		break;
	}
	let i = r === -1 ? void 0 : e[r];
	if (i?.value === t.value) {
		let n;
		for (let t = r - 1; t >= 0; t--) if (e[t].time < i.time) {
			n = e[t];
			break;
		}
		if (n?.value === t.value) {
			let n = [...e];
			return n[r] = t, n.sort((e, t) => e.time - t.time);
		}
		return [...e, t].sort((e, t) => e.time - t.time);
	}
	return [...e, t].sort((e, t) => e.time - t.time);
}
function Cn(e, t) {
	for (let n = e.length - 1; n >= 0; n--) if (e[n].time < t) return e[n].value !== null;
	return !1;
}
function wn(e, t) {
	let n = e.findIndex((e) => e.time >= t);
	if (n === -1) return Qt(e.length > 1 ? [e[e.length - 1]] : e);
	let r = Math.max(0, n - 1);
	return r === 0 ? e : Qt(e.slice(r));
}
var Tn = class {
	constructor(e) {
		this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "", this.debugPerformance = !1, this._prevKey = "", this._nextSessionId = 0, this._progressUpdateScheduled = !1, this._lastProgressUpdateMs = 0, this.host = e, e.addController(this);
	}
	hostConnected() {}
	hostDisconnected() {}
	_createSession(e, t, n) {
		this._session && (this._session.cancelled = !0);
		let r = {
			id: ++this._nextSessionId,
			startTime: t.getTime(),
			endTime: n.getTime(),
			cancelled: !1,
			activeLoads: 0,
			sources: [...e],
			sourceStates: new Map(e.map((e) => [e.id, "queued"])),
			activeEntityLoads: /* @__PURE__ */ new Map(),
			accumulator: new an()
		};
		return this._session = r, r;
	}
	_cancelSession() {
		this._session && (this._session.cancelled = !0), this._session = void 0, this._progressUpdateScheduled = !1;
	}
	_activeSession(e, t) {
		let n = this._session;
		if (n && !n.cancelled) return n.startTime === e.getTime() && n.endTime === t.getTime() ? n : void 0;
	}
	_isCurrentSession(e) {
		return this._session === e && !e.cancelled;
	}
	_addSessionSources(e, t) {
		let n = new Set(e.sources.map((e) => e.id));
		for (let r of t) n.has(r.id) || (n.add(r.id), e.sources.push(r));
	}
	_hasActiveEntityLoad(e, t) {
		return (e.activeEntityLoads.get(bn(t)) ?? 0) > 0;
	}
	_beginLoad(e, t) {
		e.activeLoads += 1;
		for (let n of t) {
			e.sourceStates.set(n.id, "loading");
			let t = bn(n);
			e.activeEntityLoads.set(t, (e.activeEntityLoads.get(t) ?? 0) + 1);
		}
	}
	_completeLoad(e, t) {
		e.activeLoads = Math.max(0, e.activeLoads - 1);
		for (let n of t) {
			let t = bn(n), r = Math.max(0, (e.activeEntityLoads.get(t) ?? 0) - 1);
			r > 0 ? e.activeEntityLoads.set(t, r) : e.activeEntityLoads.delete(t);
		}
		this.loading = e.activeLoads > 0;
	}
	_sessionSources(e, t) {
		return t.filter((t) => e.sourceStates.has(t.source.id));
	}
	_hasAccumulatorSeries(e, t) {
		return t.kind === "entity_attribute" ? e.accumulator.hasFullStates(t.entityId) : e.accumulator.hasStates(t.entityId);
	}
	_availableSessionSeries(e, t, n, r, i) {
		let a = this._sessionSources(e, i), o = new Set(a.map((e) => e.source.id));
		for (let i of e.sources) !o.has(i.id) && e.sourceStates.has(i.id) && this._hasAccumulatorSeries(e, i) && (a.push(e.accumulator.buildSeries(i, t, n, r)), o.add(i.id));
		return a;
	}
	_requestProgressUpdate(e) {
		if (this._progressUpdateScheduled) return;
		this._progressUpdateScheduled = !0;
		let t = M() - this._lastProgressUpdateMs, n = Math.max(0, _n - t);
		setTimeout(() => {
			requestAnimationFrame(() => {
				this._progressUpdateScheduled = !1, this._isCurrentSession(e) && (this._lastProgressUpdateMs = M(), this.host.requestUpdate());
			});
		}, n);
	}
	fetch(e, t, n, r) {
		let i = `${yt(t)}|${n.getTime()}|${r.getTime()}`;
		if (i === this._prevKey && !this.error) return;
		if (this._prevKey = i, t.length === 0) {
			this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "", this.host.requestUpdate();
			return;
		}
		if (!e) {
			this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = "No hass object", this.host.requestUpdate();
			return;
		}
		let a = this._createSession(t, n, r), o = M();
		this.series = [], this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !0, this.error = "", this._beginLoad(a, t), this.debugPerformance && N(this.debugPerformance, "controller.fetch_start", {
			sessionId: a.id,
			sourceCount: t.length,
			rangeHours: Math.round((r.getTime() - n.getTime()) / 36e3) / 100
		}), this.host.requestUpdate(), mn(e, a.sources, n, r, (t, i) => {
			if (!this._isCurrentSession(a)) return;
			let o = M(), s = this._availableSessionSeries(a, e, n, r, t);
			this.series = this._mergeSeries(this.series.filter((e) => !a.sources.some((t) => t.id === e.source.id)), s), this.changedSourceIds = new Set(i);
			for (let e of s) a.sourceStates.set(e.source.id, "partial");
			this._requestProgressUpdate(a), this.debugPerformance && N(this.debugPerformance, "controller.progress_update", {
				sessionId: a.id,
				sourceCount: t.length,
				pointCount: t.reduce((e, t) => e + t.points.length, 0),
				updateDurationMs: Math.round(M() - o)
			});
		}, this.debugPerformance ? (e) => {
			N(this.debugPerformance, e.event, e.details);
		} : void 0, {
			isCancelled: () => !this._isCurrentSession(a),
			chunkTimeoutMs: gn,
			accumulator: a.accumulator
		}).then((i) => {
			this._isCurrentSession(a) && vn(() => {
				if (!this._isCurrentSession(a)) return;
				let s = M(), c = this._availableSessionSeries(a, e, n, r, i), l = this._mergeSeries(this.series.filter((e) => !a.sources.some((t) => t.id === e.source.id)), c);
				xn(this.series, l) || (this.series = l), this.changedSourceIds = /* @__PURE__ */ new Set();
				for (let e of c) a.sourceStates.set(e.source.id, "ready");
				this._completeLoad(a, t), this.host.requestUpdate(), this.debugPerformance && N(this.debugPerformance, "controller.fetch_complete", {
					sessionId: a.id,
					sourceCount: i.length,
					pointCount: i.reduce((e, t) => e + t.points.length, 0),
					totalDurationMs: Math.round(M() - o),
					updateDurationMs: Math.round(M() - s)
				});
			});
		}).catch((e) => {
			if (this._isCurrentSession(a)) {
				for (let e of t) a.sourceStates.set(e.id, "error");
				this.error = yn(e), this._completeLoad(a, t), this.host.requestUpdate(), this.debugPerformance && N(this.debugPerformance, "controller.fetch_error", {
					sessionId: a.id,
					totalDurationMs: Math.round(M() - o),
					error: this.error
				});
			}
		});
	}
	setImportedSeries(e, t, n) {
		this._cancelSession(), this.series = e, this.changedSourceIds = new Set(e.map((e) => e.source.id)), this.loading = !1, this.error = "", this._prevKey = `${yt(e.map((e) => e.source))}|${t.getTime()}|${n.getTime()}`, this.host.requestUpdate();
	}
	setError(e) {
		this._cancelSession(), this.changedSourceIds = /* @__PURE__ */ new Set(), this.loading = !1, this.error = e, this.host.requestUpdate();
	}
	clearChangedSourceIds() {
		this.changedSourceIds.size !== 0 && (this.changedSourceIds = /* @__PURE__ */ new Set());
	}
	addSources(e, t, n, r) {
		if (!e || t.length === 0) return;
		let i = this._activeSession(n, r) ?? this._createSession(this.series.map((e) => e.source), n, r), a = /* @__PURE__ */ new Set([...this.series.map((e) => e.source.id), ...i.sourceStates.keys()]), o = t.filter((e) => !a.has(e.id));
		if (o.length === 0) return;
		let s = new Set(i.activeEntityLoads.keys());
		this._addSessionSources(i, o);
		let c = o.filter((e) => !this._hasActiveEntityLoad(i, e)), l = new Set(c.map((e) => e.id)), u = i.sources.filter((e) => l.has(e.id) || !s.has(bn(e))), d = M();
		for (let e of o) i.sourceStates.set(e.id, c.includes(e) ? "queued" : "loading");
		if (c.length === 0) {
			let t = this._availableSessionSeries(i, e, n, r, []);
			if (t.length > 0) {
				this._mergePartial(t), this.changedSourceIds = new Set(t.map((e) => e.source.id));
				for (let e of t) i.sourceStates.set(e.source.id, "partial");
			}
			this.loading = i.activeLoads > 0, this._requestProgressUpdate(i), this.debugPerformance && N(this.debugPerformance, "controller.add_sources_joined_active_load", {
				sessionId: i.id,
				sourceCount: o.length,
				existingSourceCount: this.series.length
			});
		} else this.loading = !0, this._beginLoad(i, c), this.debugPerformance && N(this.debugPerformance, "controller.add_sources_start", {
			sessionId: i.id,
			sourceCount: c.length,
			joinedActiveSourceCount: o.length - c.length,
			existingSourceCount: this.series.length,
			rangeHours: Math.round((r.getTime() - n.getTime()) / 36e3) / 100
		}), this.host.requestUpdate(), mn(e, u, n, r, (t, a) => {
			if (!this._isCurrentSession(i)) return;
			let o = M(), s = this._availableSessionSeries(i, e, n, r, t);
			this._mergePartial(s), this.changedSourceIds = new Set(a);
			for (let e of s) i.sourceStates.set(e.source.id, "partial");
			this._requestProgressUpdate(i), this.debugPerformance && N(this.debugPerformance, "controller.add_sources_progress", {
				sessionId: i.id,
				sourceCount: t.length,
				pointCount: t.reduce((e, t) => e + t.points.length, 0),
				mergeDurationMs: Math.round(M() - o)
			});
		}, this.debugPerformance ? (e) => {
			N(this.debugPerformance, e.event, e.details);
		} : void 0, {
			isCancelled: () => !this._isCurrentSession(i),
			chunkTimeoutMs: gn,
			accumulator: i.accumulator
		}).then((t) => {
			this._isCurrentSession(i) && vn(() => {
				if (!this._isCurrentSession(i)) return;
				let a = M(), o = this._availableSessionSeries(i, e, n, r, t), s = this._mergeSeries(this.series, o);
				xn(this.series, s) || (this.series = s), this.changedSourceIds = /* @__PURE__ */ new Set();
				for (let e of o) i.sourceStates.set(e.source.id, "ready");
				this._completeLoad(i, c), this.host.requestUpdate(), this.debugPerformance && N(this.debugPerformance, "controller.add_sources_complete", {
					sessionId: i.id,
					sourceCount: t.length,
					pointCount: t.reduce((e, t) => e + t.points.length, 0),
					totalDurationMs: Math.round(M() - d),
					mergeDurationMs: Math.round(M() - a)
				});
			});
		}).catch((e) => {
			if (this._isCurrentSession(i)) {
				for (let e of c) i.sourceStates.set(e.id, "error");
				this.error = yn(e), this._completeLoad(i, c), this.host.requestUpdate(), this.debugPerformance && N(this.debugPerformance, "controller.add_sources_error", {
					sessionId: i.id,
					totalDurationMs: Math.round(M() - d),
					error: this.error
				});
			}
		});
	}
	updateLivePoints(e, t, n, r) {
		if (!e || t.length === 0 || this.series.length === 0) return;
		let i = n.getTime(), a = r.getTime(), o = !1, s = new Map(t.map((e) => [e.id, e])), c = this.series.map((t) => {
			let n = s.get(t.source.id);
			if (!n) return t;
			let r = nn(e, n, a);
			if (!r) return t;
			let c = {
				...r,
				time: Math.min(Math.max(r.time, i), a)
			}, l = wn(Sn(t.points, c), i);
			return l === t.points ? t : (o = !0, {
				...t,
				points: l
			});
		});
		o && (this.series = c, this.changedSourceIds = /* @__PURE__ */ new Set(), this.host.requestUpdate());
	}
	_mergeSeries(e, t) {
		let n = [...e];
		for (let e of t) {
			let t = n.findIndex((t) => t.source.id === e.source.id);
			t === -1 ? n.push(e) : n[t] = e;
		}
		return n;
	}
	_mergePartial(e) {
		this.series = this._mergeSeries(this.series, e);
	}
	removeSources(e) {
		if (e.length === 0) return;
		let t = new Set(e);
		this.series = this.series.filter((e) => !t.has(e.source.id)), this.changedSourceIds = /* @__PURE__ */ new Set();
		for (let t of e) this._session?.sourceStates.delete(t);
		this._prevKey = `${yt(this.series.map((e) => e.source))}|`, this.host.requestUpdate();
	}
}, En = [
	"#ff9800",
	"#42a5f5",
	"#66bb6a",
	"#ec407a",
	"#ab47bc",
	"#26a69a"
], Dn = {
	current_temperature: "#42a5f5",
	temperature: "#ff9800"
}, On = new Set(Object.values(Dn)), kn = En.filter((e) => !On.has(e)), An = /* @__PURE__ */ new Set([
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
function jn(e) {
	return kn[e % kn.length];
}
function Mn(e) {
	return e.trim().toLowerCase();
}
function Nn(e) {
	return typeof CSS > "u" || typeof CSS.supports != "function" || CSS.supports("color", e);
}
function Pn(e) {
	let t = e.trim();
	if (!t) return;
	let n = t.replace(/[\s_-]+/g, "").toLowerCase();
	if (An.has(t)) return `var(--${t}-color, ${n !== t && Nn(n) ? n : t})`;
	if (Nn(t)) return t;
	if (n !== t && Nn(n)) return n;
}
function Fn(e) {
	return `hsl(${(e * 137.508 % 360).toFixed(1)} 68% 52%)`;
}
function In(e, t, n) {
	let r = Pn(e);
	if (r && !t.has(Mn(r))) return r;
	let i = [
		...kn.slice(n % kn.length),
		...kn.slice(0, n % kn.length),
		...En
	];
	for (let e of i) if (!t.has(Mn(e))) return e;
	let a = n, o = Fn(a);
	for (; t.has(Mn(o));) a += 1, o = Fn(a);
	return o;
}
function Ln(e) {
	return Mn(e);
}
function Rn(e) {
	let t = e?.trim().toLowerCase();
	if (t) {
		if (t === "°c" || t === "c" || t === "celsius") return "c";
		if (t === "°f" || t === "f" || t === "fahrenheit") return "f";
		if (t === "k" || t === "kelvin") return "k";
	}
}
function P(e) {
	return Rn(e) !== void 0;
}
function zn(e, t) {
	let n = Rn(e), r = Rn(t);
	return n !== void 0 && n === r;
}
function Bn(e) {
	let t = Rn(e);
	return t ? `temperature:${t}` : e && e.trim() !== "" ? e : "__unitless__";
}
function Vn(e) {
	if (!Number.isFinite(e) || Number.isInteger(e)) return 0;
	let t = e.toString().toLowerCase();
	if (t.includes("e-")) {
		let [e, n] = t.split("e-"), r = e.split(".")[1]?.length ?? 0;
		return Math.min(r + Number(n), 4);
	}
	return Math.min(t.split(".")[1]?.length ?? 0, 4);
}
function Hn(e, t) {
	let n = 10 ** t;
	return Math.round(e * n) / n;
}
function Un(e, t, n = 5) {
	if (!Number.isFinite(e) || !Number.isFinite(t)) return [e, t];
	let r = Math.abs(t - e);
	if (r < 1e-10) return [e];
	let i = Wn(r / (Math.max(n, 2) - 1)), a = Math.floor(e / i) * i, o = Math.ceil(t / i) * i, s = i * 1e-8, c = [];
	for (let e = a; e <= o + s; e += i) c.push(Gn(e, i));
	return c;
}
function Wn(e) {
	if (e <= 0) return 1;
	let t = Math.floor(Math.log10(Math.abs(e))), n = e / 10 ** t, r;
	return r = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10, r * 10 ** t;
}
function Gn(e, t) {
	let n = Math.max(0, -Math.floor(Math.log10(Math.abs(t) || 1)) + 1);
	return parseFloat(e.toFixed(n));
}
function Kn(e) {
	let t = 0;
	for (let n of e) {
		let [e, r = "0"] = String(n).toLowerCase().split("e"), i = e.split(".")[1]?.length ?? 0;
		t = Math.max(t, i - Number(r));
	}
	return t;
}
function qn(e, t, n) {
	let r = t - e;
	if (r < 1e-6) {
		let r = Math.max(Math.abs(t) * .05, 1);
		return {
			min: Hn(e - r, n),
			max: Hn(t + r, n)
		};
	}
	let i = Math.max(r * .08, 10 ** -n), a = 10 ** n, o = Math.ceil(i * a) / a;
	return {
		min: Hn(e - o, n),
		max: Hn(t + o, n)
	};
}
function Jn(e) {
	return 28 + (Math.max(e, 1) - 1) * 214 + 180 + 18;
}
var Yn = .1, Xn = 12, Zn = 2.5;
function Qn(e) {
	return Math.max(e.max - e.min, 1e-9);
}
function $n(e) {
	return (e.min + e.max) / 2;
}
function er(e) {
	return Math.log10(Math.max(Math.abs(e), 1e-9));
}
function tr(e, t) {
	let n = Math.abs(er(Qn(e)) - er(Qn(t))), r = Math.abs(er($n(e)) - er($n(t))), i = nr(e.unit) === nr(t.unit) ? 0 : 2;
	return n + r * .6 + i;
}
function nr(e) {
	return Bn(e);
}
function rr(e) {
	return e.length > 0 && e.every((e) => P(e.unit));
}
function ir(e) {
	if (e.length < 2) return !1;
	let t = Math.min(...e.map((e) => e.min)), n = Math.max(...e.map((e) => e.max)), r = Math.max(n - t, 1e-9), i = e.map((e) => e.max - e.min).filter((e) => e > 1e-6);
	if (i.length < 2) return !1;
	let a = Math.min(...i), o = Math.max(...i), s = i.find((e) => e / r <= Yn);
	return s !== void 0 && r / s >= Zn && (o / Math.max(a, 1e-9) >= Xn || r / a >= Xn);
}
function ar(e) {
	let t = e[0], n = e[1], r = -1e400;
	for (let i = 0; i < e.length; i++) for (let a = i + 1; a < e.length; a++) {
		let o = tr(e[i], e[a]);
		o > r && (r = o, t = e[i], n = e[a]);
	}
	return t.order <= n.order ? [t, n] : [n, t];
}
function or(e, t) {
	let n = e.filter((e) => e.scalePreference === "primary"), r = e.filter((e) => e.scalePreference === "secondary"), i = e.filter((e) => e.scalePreference === "auto");
	if (r.length > 0 && r.length < e.length) return [[...n, ...i], r];
	if (n.length > 0 || !t || !ir(e)) return [e, []];
	let [a, o] = ar(e), s = [], c = [];
	for (let t of e) t.id === a.id ? s.push(t) : t.id === o.id ? c.push(t) : tr(t, a) <= tr(t, o) ? s.push(t) : c.push(t);
	return [s, c];
}
function sr(e, t) {
	let n = cr(e);
	return n.length >= 2 ? [n[0].series, n[1].series] : or(e, t);
}
function cr(e) {
	let t = [];
	for (let n of e) {
		let e = nr(n.unit), r = t.find((t) => t.unit === e);
		r ? r.series.push(n) : t.push({
			unit: e,
			series: [n]
		});
	}
	return t;
}
function lr(e) {
	let t = cr(e);
	if (t.length <= 2) return [e];
	let n = [];
	for (let e = 0; e < t.length; e += 2) n.push(t.slice(e, e + 2).flatMap((e) => e.series));
	return n;
}
function ur(e, t, n, r, i) {
	let a = Math.min(...r.map((e) => e.min)), o = Math.max(...r.map((e) => e.max)), s = Math.max(...r.map((e) => e.precision)), c = qn(a, o, s), l = Un(c.min, c.max);
	return {
		ids: new Set(r.map((e) => e.id)),
		graphKey: e,
		sourceGraphKey: t,
		axis: n,
		min: c.min,
		max: c.max,
		precision: Math.max(s, Kn(l)),
		ticks: l,
		top: i,
		height: 180
	};
}
function dr(e, t = {}) {
	let n = t.autoScaleSplit ?? !0, r = [];
	for (let [t, n] of e.entries()) {
		if (n.valueType !== "number" && n.valueType !== "boolean") continue;
		let e = n.points.flatMap((e) => Zt(e.value) ?? []), i = n.scaleMode === "manual" && n.scaleMin !== void 0 ? n.scaleMin : 0, a = n.scaleMode === "manual" && n.scaleMax !== void 0 ? n.scaleMax : 1, o = n.valueType === "boolean" ? 0 : e.length > 0 ? Math.min(...e) : Math.min(i, a), s = n.valueType === "boolean" ? 1 : e.length > 0 ? Math.max(...e) : Math.max(i, a), c = n.valueType === "boolean" || e.length === 0 ? 0 : Math.max(...e.map((e) => Vn(e))), l = n.valueType === "boolean" ? "group:boolean" : n.scaleGroupKey, u = r.find((e) => e.key === l);
		u || (u = {
			key: l,
			series: []
		}, r.push(u)), n.scaleMode === "manual" && (n.scaleMin !== void 0 && (o = Math.min(o, n.scaleMin)), n.scaleMax !== void 0 && (s = Math.max(s, n.scaleMax))), u.series.push({
			id: n.id,
			unit: n.unit,
			min: o,
			max: s,
			precision: c,
			scalePreference: n.scalePreference,
			order: t
		});
	}
	let i = 0;
	return r.flatMap((e) => (e.key === "group:boolean" ? [e.series] : lr(e.series)).flatMap((t, r) => {
		let a = r === 0 ? e.key : `${e.key}::unit-graph:${r + 1}`, o = n && e.key !== "group:temperature" && !rr(t), [s, c] = e.key === "group:boolean" ? [t, []] : sr(t, o), l = 28 + i++ * 214, u = ur(a, e.key, "left", s, l);
		return c.length > 0 ? [u, ur(a, e.key, "right", c, l)] : [u];
	}));
}
function fr(e, t, n, r) {
	let i = r * 4;
	if (e.length <= i) return e;
	let a = /* @__PURE__ */ new Map();
	e.forEach((e, i) => {
		let o = Math.floor(n + (e.time - t.start) / (t.end - t.start) * r), s = a.get(o);
		s ? s.push({
			...e,
			index: i
		}) : a.set(o, [{
			...e,
			index: i
		}]);
	});
	let o = /* @__PURE__ */ new Map();
	for (let e of a.values()) {
		let t = e[0], n = e[e.length - 1], r = e.reduce((e, t) => t.value < e.value ? t : e, t), i = e.reduce((e, t) => t.value > e.value ? t : e, t);
		for (let e of [
			t,
			r,
			i,
			n
		]) o.set(e.index, e);
	}
	return [...o.values()].sort((e, t) => e.index - t.index).map(({ time: e, value: t }) => ({
		time: e,
		value: t
	}));
}
function pr(e, t) {
	return 40 + (e - t.start) / (t.end - t.start) * 640;
}
function mr(e, t) {
	let n = t.max - t.min;
	if (n < 1e-6) return t.top + t.height / 2;
	let r = t.height - 10;
	return t.top + 5 + r - (e - t.min) / n * r;
}
function hr(e, t) {
	if (e.length === 0) return;
	if (t <= e[0].time) return e[0].value;
	let n = e[e.length - 1];
	if (t >= n.time) return n.value;
	for (let n = 0; n < e.length - 1; n++) {
		let r = e[n], i = e[n + 1];
		if (t >= r.time && t <= i.time) {
			let e = i.time - r.time;
			return e <= 0 ? r.value : r.value + (t - r.time) / e * (i.value - r.value);
		}
	}
}
function gr(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		if (!n.id.startsWith("attr:")) continue;
		let e = n.id.split(":");
		if (e.length < 3) continue;
		let r = e[1], i = e.slice(2).join(":");
		t.has(r) || t.set(r, {});
		let a = t.get(r);
		i === "current_temperature" || i === "temperature" && !a.temp ? a.temp = n.id : i === "hvac_action" && (a.hvac = n.id);
	}
	for (let [, e] of t) if (e.temp && e.hvac) return {
		tempId: e.temp,
		hvacId: e.hvac
	};
}
function _r(e, t, n) {
	let r = gr(e);
	if (!r) return [];
	let i = e.find((e) => e.id === r.tempId), a = e.find((e) => e.id === r.hvacId);
	if (!i || !a) return [];
	let o = t.find((e) => e.ids.has(i.id));
	if (!o) return [];
	let s = i.points.flatMap((e) => {
		let t = Zt(e.value);
		return t === void 0 ? [] : [{
			time: e.time,
			value: t
		}];
	}).sort((e, t) => e.time - t.time);
	return s.length === 0 ? [] : vr(a.points, n).filter((e) => e.value === "heating").reduce((e, t) => {
		let n = e[e.length - 1];
		return n && Math.abs(n.end - t.start) < 1 ? n.end = t.end : e.push({
			start: t.start,
			end: t.end
		}), e;
	}, []).flatMap(({ start: e, end: t }, r) => {
		let i = [
			{
				time: e,
				value: hr(s, e)
			},
			...s.filter((n) => n.time > e && n.time < t),
			{
				time: t,
				value: hr(s, t)
			}
		].filter((e) => e.value !== void 0);
		if (i.length === 0) return [];
		let c = o.top + o.height, l = [
			`${pr(e, n).toFixed(1)},${c.toFixed(1)}`,
			...i.map((e) => `${pr(e.time, n).toFixed(1)},${mr(e.value, o).toFixed(1)}`),
			`${pr(t, n).toFixed(1)},${c.toFixed(1)}`
		].join(" ");
		return [{
			id: `${a.id}:heat:${r}`,
			points: l
		}];
	});
}
function vr(e, t) {
	let n = Date.now(), r = [...e].sort((e, t) => e.time - t.time), i = r.findIndex((e) => e.time >= t.start), a = i === -1 ? r.length : i, o = a > 0 ? r.slice(a - 1) : r;
	return o.flatMap((e, r) => {
		let i = Math.max(e.time, t.start), a = Math.min(o[r + 1]?.time ?? t.end, t.end, n);
		return a > i ? [{
			start: i,
			end: a,
			value: e.value
		}] : [];
	});
}
var yr = 36;
function F(e, t) {
	return 40 + (e - t.start) / (t.end - t.start) * 640;
}
function I(e, t) {
	let n = t.max - t.min;
	if (n < 1e-6) return t.top + t.height / 2;
	let r = t.height - 10;
	return t.top + 5 + r - (e - t.min) / n * r;
}
function br(e, t) {
	return t.find((t) => t.ids.has(e.id));
}
function xr(e, t) {
	return Sr(e, t, !0);
}
function Sr(e, t, n) {
	let r = Date.now(), i = [...e.points].sort((e, t) => e.time - t.time), a = i.findIndex((e) => e.time >= t.start), o = a === -1 ? i.length : a, s = o > 0 ? i.slice(o - 1) : i;
	return s.flatMap((e, i) => {
		let a = Math.max(e.time, t.start), o = s[i + 1]?.time, c = n ? t.end : e.time, l = Math.min(o ?? c, t.end, r), u = e.value;
		return l > a && u !== null ? [{
			start: a,
			end: l,
			value: u
		}] : [];
	});
}
var Cr = /* @__PURE__ */ new Set([
	"off",
	"idle",
	"none",
	"false"
]);
function wr(e, t, n, r) {
	if (typeof e == "boolean") return e ? t : "var(--better-history-muted-color, var(--secondary-text-color, #888))";
	let i = String(e);
	return Cr.has(i.toLowerCase()) ? "var(--better-history-muted-color, var(--secondary-text-color, #888))" : (n.has(i) || n.set(i, En[(r + n.size) % En.length]), n.get(i));
}
function Tr(e, t) {
	return e + 34 + Math.max(t - 1, 0) * 14;
}
function Er(e, t, n, r) {
	return e.flatMap((e) => {
		if (e.valueType !== "number" && e.valueType !== "boolean" || e.lineMode === "column") return [];
		let i = br(e, t);
		if (!i) return [];
		let { path: a, pathLength: o, endX: s } = Dr(e, n, i, r);
		return [{
			id: e.id,
			color: e.color,
			path: a,
			pathLength: o,
			endX: s,
			lineWidth: e.lineWidth
		}];
	});
}
function Dr(e, t, n, r) {
	let i = e.lineMode === "line" ? Lr : Ir, a = Or(kr(e.points, t, e.lineMode, r)).map((e) => fr(e, t, 40, 640)), o = a.map((e) => i(e, t, n)), s = a[a.length - 1], c = s?.[s.length - 1];
	return {
		path: o.map((e) => `M${e.points}`).join(" "),
		pathLength: o.reduce((e, t) => e + t.pathLength, 0),
		endX: c ? Number(F(c.time, t).toFixed(1)) : 0,
		displayPoints: a.flat()
	};
}
function Or(e) {
	let t = [], n = [];
	for (let r of e) {
		if (r.value !== null) {
			n.push({
				time: r.time,
				value: r.value
			});
			continue;
		}
		let e = n[n.length - 1];
		e && (r.time > e.time && n.push({
			time: r.time,
			value: e.value
		}), t.push(n), n = []);
	}
	return n.length > 0 && t.push(n), t;
}
function kr(e, t, n, r) {
	let i = e.map((e) => ({
		time: e.time,
		value: Zt(e.value) ?? null
	})).sort((e, t) => e.time - t.time), a = i.filter((e) => e.time >= t.start && e.time <= t.end);
	if (n === "line") return jr(i, a, t);
	let o = [...i].reverse().find((e) => e.time < t.start), s = o && (a.length === 0 || a[0].time > t.start) ? [{
		time: t.start,
		value: o.value
	}, ...a] : a, c = s[s.length - 1];
	return r.extendStairToEnd && c && c.time < t.end ? [...s, {
		time: t.end,
		value: c.value
	}] : s;
}
function Ar(e, t, n) {
	if (!e || !t || e.value === null || e.time === t.time || e.time > n || t.time < n) return;
	if (t.value === null) return {
		time: n,
		value: e.value
	};
	let r = (n - e.time) / (t.time - e.time);
	return {
		time: n,
		value: e.value + (t.value - e.value) * r
	};
}
function jr(e, t, n) {
	let r = [...e].reverse().find((e) => e.time < n.start), i = e.find((e) => e.time > n.start), a = [...e].reverse().find((e) => e.time < n.end), o = e.find((e) => e.time > n.end), s = t[0]?.time === n.start ? void 0 : Ar(r, i, n.start), c = t[t.length - 1]?.time === n.end ? void 0 : Ar(a, o, n.end);
	return [
		s,
		...t,
		c
	].filter((e) => e !== void 0);
}
function Mr(e) {
	return e.min <= 0 && e.max >= 0 ? 0 : e.min > 0 ? e.min : e.max;
}
function Nr(e, t, n, r) {
	return e.flatMap((e) => {
		if (e.valueType !== "number" && e.valueType !== "boolean" || e.lineMode !== "column") return [];
		let i = br(e, t);
		if (!i) return [];
		let a = I(Mr(i), i);
		return Sr(e, n, r.extendColumnToEnd).flatMap((t, r) => {
			let o = Zt(t.value);
			if (o === void 0) return [];
			let s = F(t.start, n), c = F(t.end, n), l = I(o, i), u = Math.max(c - s, 1);
			return [{
				id: `${e.id}:${r}`,
				x: s,
				y: Math.min(l, a),
				width: u,
				height: Math.max(Math.abs(a - l), 1),
				fill: e.color
			}];
		});
	});
}
function Pr(e, t, n) {
	let r = t + 10, i = 0;
	return e.flatMap((e, t) => {
		if (e.valueType === "number" || e.valueType === "boolean") return [];
		let a = r + i * 14;
		i += 1;
		let o = /* @__PURE__ */ new Map();
		return xr(e, n).reduce((n, r) => {
			let i = wr(r.value, e.color, o, t), a = n[n.length - 1];
			return a && a.fill === i && Math.abs(a.end - r.start) < 1 ? a.end = r.end : n.push({
				start: r.start,
				end: r.end,
				fill: i
			}), n;
		}, []).map((t, r) => {
			let i = F(t.start, n), o = Math.max(F(t.end, n) - i, 1);
			return {
				id: `${e.id}:${r}`,
				x: i,
				y: a,
				width: o,
				fill: t.fill
			};
		});
	});
}
function Fr(e) {
	return e.flatMap((e) => {
		let t = e.height - 10;
		return e.ticks.map((n) => ({
			y: e.top + 5 + t - (n - e.min) / (e.max - e.min) * t,
			value: Rr(n, Kn(e.ticks))
		}));
	});
}
function Ir(e, t, n) {
	if (e.length === 0) return {
		points: "",
		pathLength: 0
	};
	if (e.length === 1) return {
		points: `${F(e[0].time, t).toFixed(1)},${I(e[0].value, n).toFixed(1)}`,
		pathLength: 0
	};
	let r = [], i = 0;
	for (let a = 0; a < e.length - 1; a++) {
		let o = e[a], s = e[a + 1], c = F(o.time, t), l = I(o.value, n), u = F(s.time, t), d = I(s.value, n);
		a === 0 && r.push(`${c.toFixed(1)},${l.toFixed(1)}`), r.push(`${u.toFixed(1)},${l.toFixed(1)}`), r.push(`${u.toFixed(1)},${d.toFixed(1)}`), i += Math.abs(u - c) + Math.abs(d - l);
	}
	return {
		points: r.join(" "),
		pathLength: i
	};
}
function Lr(e, t, n) {
	if (e.length === 0) return {
		points: "",
		pathLength: 0
	};
	let r = 0, i;
	return {
		points: e.map((e) => {
			let a = F(e.time, t), o = I(e.value, n);
			return i && (r += Math.hypot(a - i.x, o - i.y)), i = {
				x: a,
				y: o
			}, `${a.toFixed(1)},${o.toFixed(1)}`;
		}).join(" "),
		pathLength: r
	};
}
function Rr(e, t) {
	let n = e.toFixed(Math.min(20, Math.max(0, t))), r = n.includes(".") ? n.replace(/\.?0+$/, "") : n;
	return r === "-0" ? "0" : r;
}
var zr = 6e4, L = 60 * zr, R = 24 * L, Br = [
	10 * zr,
	15 * zr,
	20 * zr,
	30 * zr,
	L,
	2 * L,
	3 * L,
	4 * L,
	6 * L,
	8 * L,
	12 * L,
	R,
	2 * R,
	3 * R,
	7 * R,
	14 * R,
	30 * R,
	60 * R,
	90 * R
];
function Vr(e, t) {
	for (let n of Br) if (e / n <= t) return n;
	return Br[Br.length - 1];
}
function Hr(e, t, n = 12) {
	let r = t - e;
	if (r <= 0) return [];
	let i = Vr(r, n), a = [], o = Math.ceil(e / i) * i;
	for (let e = o; e < t; e += i) {
		let t = new Date(e);
		a.push({
			time: e,
			bold: t.getHours() === 0 && t.getMinutes() === 0
		});
	}
	return a;
}
function Ur(e, t) {
	let n = new Date(e), r = t / R;
	if (r > 88) {
		let e = n.toLocaleString("default", { month: "short" }), t = n.getFullYear();
		return n.getMonth() === 0 ? `${e} ${t}` : e;
	}
	if (r > 35) {
		let e = n.toLocaleString("default", { month: "short" });
		return `${n.getDate()} ${e}`;
	}
	if (r > 7) return `${n.getDate()}/${n.getMonth() + 1}`;
	if (r > 2) return n.toLocaleString("default", { weekday: "short" });
	let i = String(n.getHours()).padStart(2, "0"), a = String(n.getMinutes()).padStart(2, "0");
	return r > .5 ? `${i}:${a}` : `${i}:${a}:${String(n.getSeconds()).padStart(2, "0")}`;
}
function Wr(e, t) {
	let n = [], r;
	for (let i of e) if (i.time < t.start) r = i;
	else {
		if (i.time > t.end) break;
		n.push(i);
	}
	return r ? [r, ...n] : n;
}
function Gr(e, t) {
	return e.map((e) => ({
		...e,
		points: Wr(e.points, t)
	}));
}
function Kr(e) {
	return e.valueType === "boolean" ? "group:boolean" : e.scaleGroupKey;
}
function qr(e) {
	return Bn(e);
}
function Jr(e, t) {
	let n = Kr(e);
	if (n === "group:boolean") return n;
	let r = [];
	for (let e of t) {
		let t = qr(e.unit);
		r.includes(t) || r.push(t);
	}
	let i = r.indexOf(qr(e.unit));
	return i < 0 || r.length <= 2 || i < 2 ? n : `${n}::unit-graph:${Math.floor(i / 2) + 1}`;
}
function Yr(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
	for (let t of e) {
		if (t.valueType !== "number" && t.valueType !== "boolean") continue;
		let e = Kr(t);
		i.set(e, [...i.get(e) ?? [], t]);
	}
	for (let e of t) {
		if (e.valueType !== "number" && e.valueType !== "boolean") continue;
		let t = Kr(e);
		r.set(t, [...r.get(t) ?? [], e]);
	}
	return [...i.entries()].flatMap(([e, t]) => Gr(r.get(e) ?? t, n));
}
function Xr(e, t, n, r = !1, i = 12, a = !0, o = !0) {
	let s = { extendStairToEnd: a }, c = { extendColumnToEnd: a }, l = dr(Yr(e, t, n), { autoScaleSplit: o }), u = Jn(new Set(l.map((e) => e.graphKey)).size), d = e.filter((e) => e.valueType !== "number" && e.valueType !== "boolean").length, f = Hr(n.start, n.end, i), p = n.end - n.start;
	return {
		allSeries: e,
		visibleSeries: t,
		timeBounds: n,
		extendStairToEnd: a,
		numericScales: l,
		plotBottom: u,
		chartHeight: Tr(u, d),
		numericLines: Er(t, l, n, s),
		numericColumns: Nr(t, l, n, c),
		segments: Pr(t, u, n),
		heatingAreas: r ? [] : _r(t, l, n),
		yAxisLabels: Fr(l),
		xAxisLabels: f.map((e) => ({
			x: F(e.time, n),
			label: Ur(e.time, p),
			bold: e.bold
		}))
	};
}
function Zr(e) {
	return `${e.time}\u0000${e.value}`;
}
function Qr(e, t, n) {
	return e.map((e) => `M${F(e.time, t).toFixed(2)},${I(e.value, n).toFixed(2)}h0`).join("");
}
function $r(e, t, n, r, i) {
	let a = [], o = [];
	for (let s of e) {
		if (s.valueType !== "number" && s.valueType !== "boolean" || s.lineMode === "column") continue;
		let e = br(s, t);
		if (!e) continue;
		let c = {
			...e,
			top: 28,
			height: i
		}, { path: l, pathLength: u, endX: d, displayPoints: f } = Dr(s, n, c, r);
		if (a.push({
			id: s.id,
			color: s.color,
			path: l,
			pathLength: u,
			endX: d,
			lineWidth: s.lineWidth
		}), !s.showPoints) continue;
		let p = new Set(s.points.flatMap((e) => {
			let t = Zt(e.value);
			return t === void 0 ? [] : [Zr({
				time: e.time,
				value: t
			})];
		})), m = Qr(f.filter((e) => p.has(Zr(e))), n, c);
		m && o.push({
			id: s.id,
			color: s.color,
			path: m,
			radius: s.pointRadius
		});
	}
	return {
		lines: a,
		pointMarkers: o
	};
}
function ei(e, t, n, r, i) {
	return e.filter((e) => (e.valueType === "number" || e.valueType === "boolean") && e.lineMode === "column").flatMap((e) => {
		let a = br(e, t);
		if (!a) return [];
		let o = {
			...a,
			top: 28,
			height: r
		}, s = I(Mr(o), o);
		return Sr(e, n, i.extendColumnToEnd).flatMap((t, r) => {
			let i = Zt(t.value);
			if (i === void 0) return [];
			let a = F(t.start, n), c = F(t.end, n), l = I(i, o);
			return [{
				id: `${e.id}:${r}`,
				x: a,
				y: Math.min(l, s),
				width: Math.max(c - a, 1),
				height: Math.max(Math.abs(s - l), 1),
				fill: e.color
			}];
		});
	});
}
function ti(e, t, n) {
	return e.filter((e) => e.valueType !== "number" && e.valueType !== "boolean").flatMap((e, r) => {
		let i = t + r * 14, a = /* @__PURE__ */ new Map();
		return xr(e, n).reduce((t, n) => {
			let i = wr(n.value, e.color, a, r), o = t[t.length - 1];
			return o && o.fill === i && Math.abs(o.end - n.start) < 1 ? o.end = n.end : t.push({
				start: n.start,
				end: n.end,
				fill: i
			}), t;
		}, []).map((t, r) => {
			let a = F(t.start, n), o = Math.max(F(t.end, n) - a, 1);
			return {
				id: `${e.id}:${r}`,
				x: a,
				y: i,
				width: o,
				fill: t.fill
			};
		});
	});
}
function ni(e) {
	return Math.max(2, Math.min(5, Math.floor((e - 10) / yr) + 1));
}
function ri(e, t) {
	let n = t - 10, r = ni(t), i = Un(e.min, e.max, r), a = Math.max(Math.abs(e.max - e.min), 1) * 1e-9, o = i.filter((t) => t >= e.min - a && t <= e.max + a), s = o.length > 0 ? o : [e.min, e.max], c = s.length > 1 ? Math.abs(s[1] - s[0]) / (e.max - e.min) * n : n, l = Math.max(1, Math.ceil(yr / Math.max(c, 1e-9))), u = s.filter((e, t) => t % l === 0), d = Kn(u);
	return u.map((t) => ({
		y: 33 + n - (t - e.min) / (e.max - e.min) * n,
		value: Rr(t, d)
	}));
}
function ii(e, t, n) {
	let r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Map();
	return {
		allSeries: e.map((e, t) => {
			let a = In(e.color, r, n * En.length + t);
			return r.add(Ln(a)), i.set(e.id, a), a === e.color ? e : {
				...e,
				color: a
			};
		}),
		visibleSeries: t.map((e) => {
			let t = i.get(e.id);
			return t && t !== e.color ? {
				...e,
				color: t
			} : e;
		})
	};
}
function ai(e, t, n, r) {
	return e.filter((e) => {
		let i = Kr(e), a = t.findIndex((e) => e.keys.includes(i)), o = a < 0 ? t.findIndex((t) => t.entityIds.has(e.entity)) : -1;
		return a === n || o === n || r && a < 0 && o < 0 && n === 0;
	});
}
function oi(e, t = 12, n = 180) {
	let r = [], i = e.timeBounds, a = e.allSeries.filter((e) => e.valueType !== "number" && e.valueType !== "boolean"), o = e.visibleSeries.filter((e) => e.valueType !== "number" && e.valueType !== "boolean"), s = i.end - i.start, c = Hr(i.start, i.end, t).map((e) => ({
		x: F(e.time, i),
		label: Ur(e.time, s),
		bold: e.bold
	}));
	if (e.numericScales.length === 0 && a.length > 0) {
		let e = o.length, t = 28 + n + 16 + 6, s = e > 0 ? 22 + e * 14 : 0, l = 28 + n + s + 18, u = l + (e > 0 ? 0 : 16), d = ii(a, o, 0);
		r.push({
			series: d.visibleSeries,
			allSeries: d.allSeries,
			scales: [],
			graphHeight: n,
			svgHeight: l,
			canvasHeight: u,
			lines: [],
			pointMarkers: [],
			columns: [],
			segments: ti(d.visibleSeries, t, i),
			yLabels: [],
			rightYLabels: [],
			xLabels: c,
			heatingAreas: []
		});
	}
	let l = [...new Set(e.numericScales.map((e) => e.graphKey))], u = l.map((t) => {
		let n = e.numericScales.filter((e) => e.graphKey === t), r = new Set(n.flatMap((e) => [...e.ids])), i = new Set(e.allSeries.filter((e) => (e.valueType === "number" || e.valueType === "boolean") && r.has(e.id)).map((e) => e.entity));
		return {
			keys: [.../* @__PURE__ */ new Set([t, n[0]?.sourceGraphKey ?? t])],
			entityIds: i
		};
	});
	for (let t = 0; t < l.length; t++) {
		let s = l[t], d = e.numericScales.filter((e) => e.graphKey === s), f = d.find((e) => e.axis === "left") ?? d[0], p = d.find((e) => e.axis === "right"), m = new Set(d.flatMap((e) => [...e.ids])), h = d[0]?.sourceGraphKey ?? s, g = e.allSeries.filter((e) => (e.valueType === "number" || e.valueType === "boolean") && Kr(e) === h), _ = g.filter((e) => Jr(e, g) === s), v = e.visibleSeries.filter((e) => m.has(e.id)), y = ai(o, u, t, !0), b = ai(a, u, t, !0), ee = [...v, ...y], x = ii([..._, ...b], ee, t), S = x.visibleSeries.filter((e) => e.valueType !== "number" && e.valueType !== "boolean"), C = S.length, te = 28 + n + 16 + 6, w = C > 0 ? 22 + C * 14 : 0, ne = 28 + n + w + 18, re = ne + (C > 0 ? 0 : 16), T = ri(f, n), ie = p ? ri(p, n) : [], ae = d.map((e) => ({
			...e,
			top: 28,
			height: n
		})), oe = ae.find((e) => e.axis === "left") ?? ae[0], se = $r(x.visibleSeries, ae, i, { extendStairToEnd: e.extendStairToEnd }, n);
		r.push({
			series: x.visibleSeries,
			allSeries: x.allSeries,
			scale: oe,
			scales: ae,
			graphHeight: n,
			svgHeight: ne,
			canvasHeight: re,
			lines: se.lines,
			pointMarkers: se.pointMarkers,
			columns: ei(x.visibleSeries, ae, i, n, { extendColumnToEnd: e.extendStairToEnd }),
			segments: ti(S, te, i),
			yLabels: T,
			rightYLabels: ie,
			xLabels: c,
			heatingAreas: e.heatingAreas.length > 0 ? _r(e.visibleSeries, ae, i) : []
		});
	}
	return r;
}
function si(e) {
	return typeof e == "number" && Number.isInteger(e) && e >= 0 && e <= 20 ? e : void 0;
}
function ci(e) {
	return e.trim() === "" ? void 0 : si(Number(e));
}
function li(e, t, n, r) {
	return si(r) ?? (!n && t.startsWith("sensor.") ? si(e?.entities?.[t]?.display_precision) : void 0);
}
var ui = /* @__PURE__ */ new Map();
function di(e, t) {
	switch (e?.locale?.number_format) {
		case "comma_decimal": return "en-US";
		case "decimal_comma": return "de";
		case "space_comma": return "fr";
		case "quote_decimal": return "de-CH";
		case "none": return "en-US";
		case "system": return;
		default: return t ?? e?.locale?.language ?? e?.language;
	}
}
function fi(e, t, n) {
	let r = si(t);
	if (typeof e != "number" || !Number.isFinite(e) || r === void 0) return String(e);
	let i = `${n ?? ""}:${r}`, a = ui.get(i);
	if (!a) {
		let e = {
			minimumFractionDigits: r,
			maximumFractionDigits: r,
			useGrouping: !1
		};
		try {
			a = new Intl.NumberFormat(n, e);
		} catch {
			a = new Intl.NumberFormat("en", e);
		}
		ui.set(i, a);
	}
	let o = a.format(e);
	return /^-0(?:[.,]0+)?$/.test(o) ? o.slice(1) : o;
}
function pi(e) {
	let { spanLeft: t, spanRight: n, tooltipWidth: r, containerWidth: i, previous: a } = e, o = 14 + r + 8, s = (e) => n + o + e <= i, c = () => t - o >= 0;
	return a === "left" ? s(32) ? "right" : c() ? "left" : s(0) ? "right" : void 0 : s(0) ? "right" : c() ? "left" : void 0;
}
function mi(e, t, n) {
	return e === "right" ? n + 14 : t - 14;
}
var hi = .5;
function gi(e) {
	return Math.max(170, Math.round(e * hi));
}
function _i(e) {
	let { spanLeft: t, spanRight: n, graphLeft: r, graphWidth: i, tooltipWidth: a, previous: o } = e, s = 14 + a + 8, c = r + i - n >= s, l = t - r >= s, u = (t + n) / 2 - r < i / 2 ? "right" : "left";
	return o === "right" && c ? "right" : o === "left" && l ? "left" : c && l ? u : c ? "right" : l ? "left" : u;
}
function vi(e, t, n) {
	return e === "right" ? {
		anchorX: t + n - 8,
		anchorEdge: "right"
	} : {
		anchorX: t + 8,
		anchorEdge: "left"
	};
}
function yi(e, t, n, r) {
	let i = Math.max(n, r - t);
	return Math.min(Math.max(e - t / 2, n), i);
}
var bi = 240, xi = 8;
function Si(e, t, n) {
	return t + (e - 40) / 640 * n;
}
var Ci = class {
	constructor(e) {
		this.tooltip = void 0, this._series = [], this._cacheKey = "", this._timeBounds = {
			start: 0,
			end: 1
		}, this._host = e, e.addController(this);
	}
	hostConnected() {}
	hostDisconnected() {
		this._frame !== void 0 && (cancelAnimationFrame(this._frame), this._frame = void 0);
	}
	hostUpdated() {
		if (!this.tooltip) return;
		let e = this._host.renderRoot?.querySelector?.(".tooltip");
		if (!(e instanceof HTMLElement)) return;
		let { height: t, width: n } = e.getBoundingClientRect(), r = this.tooltip.rowCount, i = this._measuredTooltip;
		t <= 0 || n <= 0 || i?.rowCount === r && Math.abs(i.height - t) < 1 && Math.abs(i.width - n) < 1 || (this._measuredTooltip = {
			rowCount: r,
			height: t,
			width: n
		}, this._apply());
	}
	sync(e, t, n, r, i, a) {
		this._timeBounds = i, this._language = a, this._rebuildCache(e, t, n);
	}
	_rebuildCache(e, t, n) {
		let r = JSON.stringify([
			e,
			n,
			this._language,
			t.map((e) => e.points.length)
		]);
		(this._fetchedRef !== t || this._cacheKey !== r) && (this._fetchedRef = t, this._cacheKey = r, this._series = e.filter((e) => !n.includes(e.id)).flatMap((e) => {
			let n = t.find((t) => t.source.id === e.id);
			return !n || n.points.length === 0 ? [] : [{
				id: e.id,
				label: e.label,
				color: e.color,
				decimals: e.decimals,
				unit: e.unit,
				points: n.points
			}];
		}), this._clear());
	}
	handlePointerMove(e) {
		let t = this._svgPoint(e);
		this._queuePoint(t);
	}
	_queuePoint(e) {
		e ? (this._pendingPoint = e, this._frame === void 0 && (this._frame = requestAnimationFrame(() => {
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
		let e = this._pendingPoint;
		if (!e) return;
		let t = this._timeAt(e.x), n = this._series.filter((t) => e.activeIds.has(t.id)), r = this._nearestPoint(n, t);
		if (!r) {
			this.tooltip !== void 0 && (this.tooltip = void 0, this._host.requestUpdate(), this._emit());
			return;
		}
		let i = r.time, a = n.flatMap((e) => {
			let t = this._pointAtOrBefore(e.points, i);
			return t && t.value !== null ? [{
				label: e.label,
				color: e.color,
				value: fi(t.value, e.decimals, this._language),
				unit: e.unit
			}] : [];
		}), o = a.length, s = this._tooltipHeight(o), c = F(i, this._timeBounds), { placement: l, anchorX: u, anchorEdge: d, y: f } = this._layout(e, c, s);
		if (a.length === 0) {
			this.tooltip !== void 0 && (this.tooltip = void 0, this._host.requestUpdate(), this._emit());
			return;
		}
		if (this.tooltip?.time === i && this.tooltip.activeLeft === e.activeLeft && this.tooltip.activeTop === e.activeTop && this.tooltip.activeWidth === e.activeWidth && this.tooltip.activeHeight === e.activeHeight && this.tooltip.activeKey === e.activeKey && Math.abs(this.tooltip.tooltipX - Math.min(Math.max(e.x, 120), 600)) < 1 && Math.abs(this.tooltip.y - f) < 1 && Math.abs(this.tooltip.anchorX - u) < 1 && this.tooltip.anchorEdge === d && this.tooltip.touch === e.touchLike && this.tooltip.placement === l && this.tooltip.rowCount === o) return;
		let p = Math.min(Math.max(e.x, 120), 600);
		this.tooltip = {
			x: c,
			tooltipX: p,
			y: f,
			anchorX: u,
			anchorEdge: d,
			touch: e.touchLike,
			placement: l,
			rowCount: o,
			activeLeft: e.activeLeft,
			activeTop: e.activeTop,
			activeWidth: e.activeWidth,
			activeHeight: e.activeHeight,
			activeKey: e.activeKey,
			time: i,
			values: a
		}, this._host.requestUpdate(), this._emit();
	}
	_layout(e, t, n) {
		let r = Si(t, e.activeLeft, e.activeWidth), i = Math.min(e.left, r), a = Math.max(e.left, r), o = this.tooltip?.placement, s = o === "left" || o === "right" ? o : void 0;
		if (e.touchLike) {
			let t = _i({
				spanLeft: i,
				spanRight: a,
				graphLeft: e.activeLeft,
				graphWidth: e.activeWidth,
				tooltipWidth: this._tooltipWidth(),
				previous: s
			}), r = this._minTooltipTop(e), o = Math.max(r, this._maxTooltipBottom(e) - n);
			return {
				placement: t,
				...vi(t, e.activeLeft, e.activeWidth),
				y: Math.min(Math.max(e.activeTop + xi, r), o)
			};
		}
		let c = pi({
			spanLeft: i,
			spanRight: a,
			tooltipWidth: this._tooltipWidth(),
			containerWidth: e.containerWidth,
			previous: s
		});
		if (c) return {
			placement: c,
			anchorX: mi(c, i, a),
			anchorEdge: c === "right" ? "left" : "right",
			y: yi(e.y, n, this._minTooltipTop(e), this._maxTooltipBottom(e))
		};
		let l = this._placement(e, n);
		return {
			placement: l,
			anchorX: e.left,
			anchorEdge: "left",
			y: this._tooltipY(e, l, n)
		};
	}
	_placement(e, t) {
		let n = e.activeTop + e.activeHeight - e.y < 120 ? "above" : "below", r = this._minTooltipTop(e), i = this._maxTooltipBottom(e), a = this._tooltipAnchorY(e) - t - 10, o = this._tooltipAnchorY(e) + t + 10, s = a >= r, c = o <= i;
		return n === "above" && s ? "above" : n === "below" && c ? "below" : s ? "above" : c ? "below" : this._tooltipAnchorY(e) - r >= i - this._tooltipAnchorY(e) ? "above" : "below";
	}
	_tooltipY(e, t, n) {
		let r = t === "above" ? this._tooltipAnchorY(e) - n - 10 : this._tooltipAnchorY(e) + 10, i = this._minTooltipTop(e), a = Math.max(i, this._maxTooltipBottom(e) - n);
		return Math.min(Math.max(r, i), a);
	}
	_tooltipAnchorY(e) {
		return Math.min(Math.max(e.y, e.activeTop + 28), e.activeTop + e.activeHeight - 28);
	}
	_tooltipHeight(e) {
		return this._measuredTooltip?.rowCount === e ? this._measuredTooltip.height : 34 + e * 18;
	}
	_tooltipWidth() {
		return this._measuredTooltip?.width ?? bi;
	}
	_minTooltipTop(e) {
		return Math.max(8, e.viewportTop + 8);
	}
	_maxTooltipBottom(e) {
		return Math.max(this._minTooltipTop(e) + 40, e.viewportBottom - 8);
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
	_nearest(e, t) {
		if (e.length === 0) return;
		let n = 0, r = e.length - 1;
		for (; n < r;) {
			let i = Math.floor((n + r) / 2);
			e[i].time < t ? n = i + 1 : r = i;
		}
		let i = e[n], a = n > 0 ? e[n - 1] : void 0;
		return a && Math.abs(a.time - t) < Math.abs(i.time - t) ? a : i;
	}
	_nearestPoint(e, t) {
		let n, r = 1e400;
		for (let i of e) {
			if (this._pointAtOrBefore(i.points, t)?.value === null) continue;
			let e = this._nearest(i.points, t);
			if (!e) continue;
			let a = Math.abs(e.time - t);
			a < r && (n = e, r = a);
		}
		return n;
	}
	_pointAtOrBefore(e, t) {
		if (e.length === 0) return;
		let n = 0, r = e.length - 1;
		for (; n < r;) {
			let i = Math.ceil((n + r) / 2);
			e[i].time <= t ? n = i : r = i - 1;
		}
		return e[n].time <= t ? e[n] : void 0;
	}
	_timeAt(e) {
		let t = Math.min(Math.max((e - 40) / 640, 0), 1);
		return this._timeBounds.start + t * (this._timeBounds.end - this._timeBounds.start);
	}
	_svgPoint(e, t = e.currentTarget) {
		if (!(t instanceof Element)) return;
		let n = e.composedPath().find((e) => e instanceof HTMLElement && e.classList.contains("graph-canvas"));
		if (!n) return;
		let r = new Set((n.dataset.seriesIds ?? "").split("|").filter((e) => e !== ""));
		if (r.size === 0) return;
		let i = t.getBoundingClientRect(), a = n.getBoundingClientRect(), o = window.innerHeight || document.documentElement.clientHeight || i.height;
		if (e.clientX < a.left || e.clientX > a.right || e.clientY < a.top || e.clientY > a.bottom) return;
		let s = a.left - i.left, c = a.top - i.top;
		return {
			x: 40 + (e.clientX - a.left) / a.width * 640,
			y: e.clientY - i.top,
			left: e.clientX - i.left,
			containerWidth: i.width,
			viewportTop: Math.max(0, -i.top),
			viewportBottom: Math.min(i.height, o - i.top),
			activeLeft: s,
			activeTop: c,
			activeWidth: a.width,
			activeHeight: a.height,
			activeIds: r,
			activeKey: [...r].join("|"),
			touchLike: e.pointerType === "touch" || window.matchMedia("(hover: none) and (pointer: coarse)").matches
		};
	}
	renderTooltip() {
		if (!this.tooltip) return O;
		let { placement: e, activeLeft: t, activeWidth: n } = this.tooltip, r = Si(this.tooltip.x, t, n), i = Si(this.tooltip.tooltipX, t, n), { anchorEdge: a, touch: o } = this.tooltip, s = o ? `max-width:min(${gi(n)}px,calc(100% - 16px));` : "", c = e === "left" || e === "right" ? `left:${this.tooltip.anchorX.toFixed(1)}px;top:${this.tooltip.y.toFixed(1)}px;transform:${a === "right" ? "translateX(-100%)" : "none"};${s}` : `left:clamp(150px,${i.toFixed(1)}px,calc(100% - 150px));top:${this.tooltip.y.toFixed(1)}px;transform:translateX(-50%);`;
		return E`
      <div class="tooltip-axis-pointer" style=${`left:${r.toFixed(1)}px;top:${this.tooltip.activeTop.toFixed(1)}px;height:${this.tooltip.activeHeight.toFixed(1)}px;`}></div>
      <div
        class="tooltip"
        data-placement=${e}
        ?data-touch=${o}
        style=${c}
      >
        <div class="tooltip-time">${new Date(this.tooltip.time).toLocaleString()}</div>
        ${this.tooltip.values.map((e) => E`
            <div class="tooltip-row">
              <span class="tooltip-dot" style=${`background:${e.color}`}></span>
              ${o ? O : E`<span class="tooltip-label">${e.label}</span>`}
              <span>${e.unit ? `${e.value}\u00a0${e.unit}` : e.value}</span>
            </div>
          `)}
      </div>
    `;
	}
}, wi = "temperature";
function Ti(e) {
	return e.join(".");
}
function Ei(e) {
	return e?.toLowerCase() === wi;
}
function Di(e, t) {
	if (!e || !t) return;
	let n = t[Ti(e)];
	return typeof n == "string" && n !== "" ? n : void 0;
}
function Oi(e) {
	return {
		id: e.id,
		kind: e.attribute ? "entity_attribute" : "entity_state",
		entityId: e.entity,
		label: e.label,
		path: e.attribute,
		valueType: e.valueType,
		unit: e.unit,
		decimals: e.decimals,
		multiplier: e.multiplier,
		scalePreference: e.scalePreference
	};
}
var ki = 24, Ai = "2.5", ji = 2.5, Mi = [
	"current_temperature",
	"temperature",
	"hvac_action"
];
function Ni(e) {
	return e.scaleMode === "manual" && (e.scaleMin !== void 0 || e.scaleMax !== void 0);
}
function Pi(e) {
	return /* @__PURE__ */ new Date(Math.floor(e.getTime() / 1e3) * 1e3);
}
function Fi(e) {
	if (e !== void 0) return Array.isArray(e) ? e : e.split(".");
}
function Ii(e) {
	return e === "line" || e === "column" ? e : "stair";
}
function Li(e) {
	return typeof e == "number" ? Number.isFinite(e) && e >= 0 ? String(e) : Ai : typeof e == "string" && e.trim() !== "" ? e.trim() : Ai;
}
function Ri(e) {
	return typeof e != "number" || !Number.isFinite(e) || e <= 0 ? ji : Math.min(8, Math.max(1, e));
}
function zi(e) {
	return e === "primary" || e === "secondary" ? e : "auto";
}
function Bi(e, t) {
	return t ? `attr:${e}:${t.join(".")}` : `state:${e}`;
}
function Vi(e) {
	return e[e.length - 1] ?? "";
}
function Hi(e, t, n) {
	let r = e?.states[t];
	return r ? n ? Jt(r, n)?.valueType ?? "string" : qt(r)?.valueType ?? "string" : "number";
}
function Ui(e, t, n) {
	let r = e?.states[t];
	return !r || mt(n ? n.reduce((e, t) => typeof e == "object" && e ? e[t] : void 0, r.attributes) : r.state);
}
function Wi(e) {
	let t = typeof e.unit == "string" && e.unit.trim() !== "", n = typeof e.scaleMin == "number" && Number.isFinite(e.scaleMin) || typeof e.scaleMax == "number" && Number.isFinite(e.scaleMax);
	return t || n;
}
function Gi(e, t, n, r) {
	if (r) return r;
	if (n) return Vi(n);
	let i = e?.states[t]?.attributes.friendly_name;
	return typeof i == "string" && i !== "" ? i : t;
}
function Ki(e, t, n, r, i) {
	if (r !== void 0) return r || void 0;
	if (n) return Di(n, i);
	let a = e?.states[t]?.attributes.unit_of_measurement;
	return typeof a == "string" && a !== "" ? a : void 0;
}
function qi(e, t, n, r) {
	return n ? `group:${n}` : r === "number" && t ? `unit:${t}` : `series:${e}`;
}
function Ji(e, t) {
	let n = t?.length === 1 ? t[0] : void 0;
	return e.startsWith("climate.") && (n === "current_temperature" || n === "temperature");
}
function Yi(e) {
	return Ji(e.entity, e.attribute);
}
function Xi(e, t, n, r, i, a) {
	let o = Fi(e.attribute), s = Bi(e.entity, o), c = Hi(n, e.entity, o), l = Ui(n, e.entity, o) && Wi(e) ? "number" : c, u = Ki(n, e.entity, o, e.unit, r), d = e.group ?? e.scaleGroup ?? (Ji(e.entity, o) ? "temperature" : void 0);
	return {
		id: s,
		entity: e.entity,
		attribute: o,
		forced: e.forced ?? !0,
		label: Gi(n, e.entity, o, e.label),
		color: e.color ?? jn(t),
		unit: u,
		decimals: si(e.decimals),
		multiplier: _t(e.multiplier),
		scaleGroupKey: qi(s, u, d, l),
		scaleMode: e.scaleMode ?? "auto",
		scaleMin: e.scaleMin,
		scaleMax: e.scaleMax,
		scalePreference: zi(e.scalePreference),
		lineMode: Ii(e.lineMode ?? i),
		lineWidth: Li(e.lineWidth ?? a),
		showPoints: e.showPoints === !0,
		pointRadius: Ri(e.pointRadius),
		valueType: l
	};
}
function Zi(e, t, n, r, i) {
	let a = n?.states[e];
	if (!a) {
		let n = `state:${e}`;
		return {
			id: n,
			entity: e,
			forced: !0,
			label: e,
			color: jn(t),
			scaleGroupKey: `series:${n}`,
			scaleMode: "auto",
			scalePreference: "auto",
			lineMode: Ii(r),
			lineWidth: Li(i),
			showPoints: !1,
			pointRadius: ji,
			valueType: "number"
		};
	}
	let o = qt(a);
	if (o) return {
		id: o.id,
		entity: e,
		forced: !0,
		label: o.label,
		color: jn(t),
		unit: o.unit,
		scaleGroupKey: qi(o.id, o.unit, void 0, o.valueType),
		scaleMode: "auto",
		scalePreference: "auto",
		lineMode: Ii(r),
		lineWidth: Li(i),
		showPoints: !1,
		pointRadius: ji,
		valueType: o.valueType
	};
}
function Qi(e, t) {
	let n = t?.states[e]?.attributes, r = n?.temperature_unit;
	if (typeof r == "string" && r !== "") return r;
	let i = n?.unit_of_measurement;
	if (typeof i == "string" && i !== "") return i;
	let a = t?.config?.unit_system?.temperature;
	return typeof a == "string" && a !== "" ? a : void 0;
}
function $i(e, t, n) {
	if (e.attribute || !e.entity.startsWith("climate.") || !n?.states[e.entity]) return [e];
	let r = Qi(e.entity, n), i = e.scaleGroupKey.startsWith("group:") ? e.scaleGroupKey.slice(6) : void 0;
	return [e, ...Mi.map((a) => {
		let o = [a], s = Bi(e.entity, o), c = Hi(n, e.entity, o), l = Dn[a] ?? jn(t()), u = a === "current_temperature" || a === "temperature" ? r : void 0, d = a === "hvac_action" ? void 0 : i ?? "temperature";
		return {
			id: s,
			entity: e.entity,
			attribute: o,
			forced: e.forced,
			label: a,
			color: l,
			unit: u,
			scaleGroupKey: qi(s, u, d, c),
			scaleMode: "auto",
			scalePreference: e.scalePreference,
			lineMode: e.lineMode,
			lineWidth: e.lineWidth,
			showPoints: e.showPoints,
			pointRadius: e.pointRadius,
			valueType: c
		};
	})];
}
function ea(e) {
	return e.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && P(e.unit))?.unit ?? e.find((e) => e.unit && P(e.unit))?.unit;
}
function ta(e) {
	let t = ea(e), n = e.some((e) => e.scaleGroupKey === "group:temperature");
	return e.map((e) => {
		let r = Ei(e.unit), i = Yi(e), a = t && (r || zn(e.unit, t) || e.unit === void 0 && i) ? t : e.unit, o = e.scaleGroupKey;
		if (a && o.startsWith("unit:")) {
			let e = o.slice(5);
			(r && e === "temperature" || zn(e, a)) && (o = `unit:${a}`);
		}
		return n && e.valueType === "number" && a && P(a) && o.startsWith("unit:") && !Ni(e) && (o = "group:temperature"), a !== e.unit || o !== e.scaleGroupKey ? {
			...e,
			unit: a,
			scaleGroupKey: o
		} : e;
	});
}
function na(e) {
	let { config: t, hass: n } = e, r = e.attributeUnits ?? t?.attributeUnits, i = t?.endDate ?? e.endDate ?? /* @__PURE__ */ new Date(), a = t?.hours ?? e.hours ?? ki, o = t?.startDate ?? e.startDate ?? /* @__PURE__ */ new Date(i.getTime() - a * 36e5), s = t?.lineMode ?? e.lineMode, c = t?.lineWidth ?? e.lineWidth, l;
	l = t?.series && t.series.length > 0 ? t.series.map((e, t) => Xi(e, t, n, r, s, c)) : (t?.defaultEntities ?? e.entities ?? []).map((e, t) => Zi(e, t, n, s, c)).filter((e) => e !== void 0);
	let u = l.length;
	return l = l.flatMap((e) => $i(e, () => u++, n)), l = ta(l), {
		startDate: Pi(o),
		endDate: Pi(i),
		showDatePicker: t?.showDatePicker ?? e.showDatePicker ?? !1,
		showEntityPicker: t?.showEntityPicker ?? e.showEntityPicker ?? !1,
		showLegend: t?.showLegend ?? e.showLegend ?? !0,
		showTooltip: t?.showTooltip ?? e.showTooltip ?? !0,
		showGrid: t?.showGrid ?? e.showGrid ?? !0,
		showScale: t?.showScale ?? e.showScale ?? !0,
		autoScaleSplit: t?.autoScaleSplit ?? e.autoScaleSplit ?? !0,
		width: t?.width ?? e.width ?? "100%",
		height: t?.height ?? e.height,
		backgroundColor: t?.backgroundColor ?? e.backgroundColor,
		title: t?.title ?? e.title,
		titleFontFamily: t?.titleFontFamily ?? e.titleFontFamily,
		titleFontSize: t?.titleFontSize ?? e.titleFontSize,
		titleColor: t?.titleColor ?? e.titleColor,
		language: e.language ?? n?.locale?.language ?? n?.language,
		series: l,
		disableClimateOverlay: t?.disableClimateOverlay ?? !1
	};
}
var ra = {
	loading: "ui.common.loading",
	empty: "ui.components.history_charts.no_history_found",
	error: "ui.components.history_charts.error",
	add_target: "ui.components.target-picker.add_target",
	attributes: "ui.dialogs.more_info_control.attributes",
	back: "ui.common.back",
	done: "ui.common.done",
	search_entity: "ui.components.entity.entity-picker.search"
}, ia = {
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
function z(e, t) {
	let n = ra[t];
	if (n && e?.localize) {
		let t = e.localize(n);
		if (t) return t;
	}
	return ia[e?.locale?.language?.split("-")[0] ?? e?.language?.split("-")[0] ?? "en"]?.[t] ?? ia.en?.[t] ?? t;
}
var aa = o`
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
`, oa = [
	"ha-icon",
	"ha-button",
	"ha-icon-button",
	"ha-svg-icon",
	"ha-entity-picker",
	"ha-input-chip",
	"ha-assist-chip",
	"ha-generic-picker"
], sa;
function ca() {
	return oa.every((e) => customElements.get(e)) ? Promise.resolve() : (sa ??= _a(oa, "Home Assistant UI components").catch((e) => {
		throw sa = void 0, e;
	}), sa);
}
var la;
function ua() {
	return customElements.get("ha-date-range-picker") ? Promise.resolve() : (la ??= _a(["ha-date-range-picker"], "ha-date-range-picker").catch((e) => {
		throw la = void 0, e;
	}), la);
}
var da, fa = !1, pa = !1;
function ma() {
	return fa || customElements.get("ha-target-picker") ? (fa = !0, Promise.resolve(!0)) : (da ??= ha().finally(() => {
		fa || (da = void 0);
	}), da);
}
async function ha() {
	try {
		await ft(["ha-target-picker"]), fa = customElements.get("ha-target-picker") !== void 0, fa || ga();
	} catch (e) {
		ga(e);
	}
	return fa;
}
function ga(e) {
	pa || (pa = !0, e instanceof Be ? console.warn(`[ha-better-history] Failed to load ha-target-picker. Missing: ${e.result.missing.join(", ") || "unknown"}. Falling back to entity-only selection.`, e.cause ?? e) : console.warn("[ha-better-history] Failed to load ha-target-picker. Falling back to entity-only selection.", e));
}
async function _a(e, t) {
	try {
		await ft(e);
		let t = e.filter((e) => !customElements.get(e));
		if (t.length > 0) throw Error(`Components were not registered: ${t.join(", ")}`);
	} catch (e) {
		throw e instanceof Be ? console.warn(`[ha-better-history] Failed to load ${t}. Missing: ${e.result.missing.join(", ") || "unknown"}.`, e.cause ?? e) : console.warn(`[ha-better-history] Failed to load ${t}.`, e), e;
	}
}
function va() {
	return customElements.get("ha-date-range-picker") !== void 0;
}
async function ya() {
	try {
		await ua();
	} catch {}
}
function ba(e) {
	return e.composedPath().some((e) => {
		let t = e.localName;
		return t === "ha-icon-button-prev" || t === "ha-icon-button-next";
	});
}
function xa(e) {
	let t = (t) => {
		ba(t) || e.onOpen?.();
	};
	return E`
    <div
      class="date-picker-wrapper"
      @click=${t}
    >
      <ha-date-range-picker
        .hass=${e.hass}
        .startDate=${e.startDate}
        .endDate=${e.endDate}
        time-picker
        extended-presets
        @wa-show=${t}
        @picker-closed=${() => e.onClose?.()}
        @value-changed=${(t) => {
		let n = t.detail, r = n.value?.startDate ?? n.startDate, i = n.value?.endDate ?? n.endDate;
		r instanceof Date && i instanceof Date && e.onChange(r, i);
	}}
      ></ha-date-range-picker>
    </div>
  `;
}
function Sa(e = window.history.state) {
	return typeof e == "object" && !!e && ("dialog" in e || "dialogData" in e || "opensDialog" in e);
}
var Ca = [
	"entity_id",
	"label_id",
	"floor_id",
	"area_id",
	"device_id"
], wa = [
	"label_id",
	"floor_id",
	"area_id",
	"device_id"
], Ta;
function Ea(e) {
	let t = (Array.isArray(e) ? e : e === void 0 ? [] : [e]).filter((e) => typeof e == "string").map((e) => e.trim()).filter(Boolean), n = [...new Set(t)];
	return n.length > 0 ? n : void 0;
}
function B(e) {
	let t = {};
	for (let n of Ca) {
		let r = Ea(e?.[n]);
		r && (t[n] = r);
	}
	return t;
}
function Da(e) {
	return Ca.every((t) => Ea(e?.[t]) === void 0);
}
function Oa(e, t) {
	let n = B(e), r = B(t), i = {};
	for (let e of Ca) i[e] = [...n[e] ?? [], ...r[e] ?? []];
	return B(i);
}
function ka(e, t, n) {
	let r = B(e);
	return B({
		...r,
		[t]: (r[t] ?? []).filter((e) => e !== n)
	});
}
function Aa(e, t) {
	let n = B(e), r = B(t);
	return Ca.every((e) => (n[e] ?? []).join("\n") === (r[e] ?? []).join("\n"));
}
function V(e) {
	return B(e).entity_id ?? [];
}
function ja(e, t) {
	let n = B(e), r = B(t);
	return wa.some((e) => {
		let t = new Set(r[e] ?? []);
		return (n[e] ?? []).some((e) => !t.has(e));
	});
}
function Ma(e, t) {
	let n = Ca.map((e) => `${e}:${(t[e] ?? []).join(",")}`).join("|");
	if (Ta?.selectionKey === n && Ta.entities === e.entities && Ta.devices === e.devices && Ta.areas === e.areas) return Ta;
	let r = new Set(t.entity_id ?? []), i = new Set(t.label_id ?? []), a = new Set(t.floor_id ?? []), o = new Set(t.area_id ?? []), s = new Set(t.device_id ?? []), c = r.size, l = Object.values(e.areas ?? {}).filter((e) => e !== void 0), u = Object.values(e.devices ?? {}).filter((e) => e !== void 0), d = Object.values(e.entities ?? {}).filter((e) => e !== void 0);
	for (let e of i) {
		for (let t of l) (t.labels ?? []).includes(e) && o.add(t.area_id);
		for (let t of u) (t.labels ?? []).includes(e) && s.add(t.id);
		for (let t of d) (t.labels ?? []).includes(e) && r.add(t.entity_id);
	}
	for (let e of a) for (let t of l) t.floor_id === e && o.add(t.area_id);
	for (let e of o) {
		for (let t of u) t.area_id === e && s.add(t.id);
		for (let t of d) t.area_id === e && r.add(t.entity_id);
	}
	for (let e of s) for (let t of d) t.device_id === e && r.add(t.entity_id);
	let f = {
		selectionKey: n,
		entities: e.entities,
		devices: e.devices,
		areas: e.areas,
		candidates: [...r],
		explicitCount: c
	};
	return Ta = f, f;
}
function Na(e, t) {
	let { candidates: n, explicitCount: r } = Ma(e, B(t));
	return n.filter((t, n) => n < r || e.states[t] !== void 0);
}
function Pa(e, t) {
	return Na(e, t).map((t) => e.states[t]).filter((e) => e !== void 0).map(qt).filter((e) => e !== void 0);
}
var Fa = 8, Ia = 50, La = 20, Ra = [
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
function za(e) {
	for (let t of e.composedPath()) {
		if (!t || typeof t != "object") continue;
		let e = t.dataset;
		if (e && e.targetType !== void 0) return e.targetType !== "entity" || typeof e.targetId != "string" || e.targetId.trim() === "" ? void 0 : {
			host: t,
			entityId: e.targetId
		};
	}
}
function Ba(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Va(e) {
	return typeof e.attributes.friendly_name == "string" ? e.attributes.friendly_name : e.entity_id;
}
function Ha(e) {
	return typeof e == "string" && e.trim() !== "" ? e : void 0;
}
function Ua(...e) {
	return e.find((e) => Ha(e) !== void 0);
}
function Wa(e) {
	return e.split(".")[0] ?? e;
}
function Ga(e) {
	return e.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function Ka(e, t) {
	let n = Va(t), r = e.entities?.[t.entity_id], i = r?.device_id ? e.devices?.[r.device_id] : void 0, a = r?.area_id ?? i?.area_id, o = a ? e.areas?.[a] : void 0, s = Ua(r?.name_by_user, r?.name, r?.original_name, n) ?? t.entity_id, c = Ua(i?.name_by_user, i?.name), l = Ua(o?.name), u = Wa(t.entity_id);
	return {
		id: t.entity_id,
		primary: n,
		secondary: t.entity_id,
		sorting_label: [n, t.entity_id].join("_"),
		search_labels: {
			entityName: s,
			friendlyName: n,
			deviceName: c ?? null,
			areaName: l ?? null,
			domainName: u,
			entityId: t.entity_id
		}
	};
}
function qa(e, t) {
	return e ? (t ?? Object.values(e.states).filter((e) => e !== void 0)).map((t) => Ka(e, t)) : [];
}
function Ja(e, t) {
	if (e === t) return 0;
	if (Math.abs(e.length - t.length) > 2) return 3;
	let n = Array.from({ length: t.length + 1 }, (e, t) => t), r = Array(t.length + 1);
	for (let i = 1; i <= e.length; i += 1) {
		r[0] = i;
		for (let a = 1; a <= t.length; a += 1) {
			let o = e[i - 1] === t[a - 1] ? 0 : 1;
			r[a] = Math.min(r[a - 1] + 1, n[a] + 1, n[a - 1] + o);
		}
		n.splice(0, n.length, ...r);
	}
	return n[t.length] ?? 3;
}
function Ya(e) {
	return [
		e.primary,
		e.secondary,
		e.id,
		...Object.values(e.search_labels).filter((e) => typeof e == "string")
	].filter((e) => typeof e == "string").map(Ga);
}
function Xa(e, t) {
	let n;
	for (let r of t) {
		if (r === e) {
			n = Math.max(n ?? 0, 120);
			continue;
		}
		let t = r.split(/[\s_.-]+/).filter(Boolean);
		t.some((t) => t === e) ? n = Math.max(n ?? 0, 110) : t.some((t) => t.startsWith(e)) ? n = Math.max(n ?? 0, 95) : r.includes(e) ? n = Math.max(n ?? 0, 80) : e.length >= 4 && t.some((t) => Ja(e, t) <= 1) && (n = Math.max(n ?? 0, 65));
	}
	return n;
}
function Za(e, t, n = La) {
	let r = Ga(t).split(/\s+/).filter(Boolean);
	return r.length === 0 ? [] : e.map((e) => {
		let t = Ya(e), n = 0;
		for (let e of r) {
			let r = Xa(e, t);
			if (r === void 0) return;
			n += r;
		}
		return {
			item: e,
			score: n
		};
	}).filter((e) => e !== void 0).sort((e, t) => t.score - e.score || e.item.primary.localeCompare(t.item.primary)).slice(0, n).map((e) => e.item);
}
var Qa = !1;
async function $a() {
	if (!Qa) {
		try {
			await ca();
		} catch {}
		Qa = eo();
	}
}
function eo() {
	return customElements.get("ha-generic-picker") !== void 0;
}
function to(e) {
	let t = e.selectedEntityId && e.hass ? e.hass.states[e.selectedEntityId] : void 0, n = Mo(e);
	return E`
    <div class="entity-picker"
      @picker-opened=${e.onEntityPickerOpened}
      @picker-closed=${e.onEntityPickerClosed}
    >
      <div class="entity-menu" ?open=${e.menuOpen} @click=${(e) => e.stopPropagation()}>
        <div class="entity-menu-top">
          <span class="entity-menu-title">${t ? Va(t) : ""}</span>
          <button class="entity-menu-close" @click=${e.onCloseMenu}>&#x2715;</button>
        </div>
        ${wo(e)}
      </div>
      <div
        class="entity-picker-row ${e.targetPickerReady ? "entity-picker-row--native" : ""}"
        @dragover=${(t) => e.onSourceDragOver(void 0, t)}
        @drop=${(t) => e.onSourceDrop(void 0, t)}
      >
        ${e.targetPickerReady ? E`
              ${fo(e)}
              ${uo(e, n)}
            ` : E`
              ${e.hideEmptyPickerState ? mo(e) : po(e)}
              ${n.map((t) => vo(t, e))}
            `}
      </div>
      ${e.hideEmptyPickerState && !e.targetPickerReady ? ho(e) : O}
      ${e.loading ? E`
            <div class="history-loading-indicator" role="status" aria-label=${z(e.hass, "loading")}>
              <span class="history-loading-spinner"></span>
              <span class="history-loading-text">${z(e.hass, "loading")}</span>
            </div>
          ` : O}
      ${yo(e)}
      ${So(e)}
    </div>
  `;
}
var no = /* @__PURE__ */ new WeakMap(), ro = Object.freeze({}), io = [
	"entity_id",
	"device_id",
	"area_id",
	"floor_id",
	"label_id"
], ao = {
	entity_id: "entity",
	device_id: "device",
	area_id: "area",
	floor_id: "floor",
	label_id: "label"
};
function oo(e) {
	return e.replace(/_/g, " ");
}
function so(e, t, n) {
	switch (t) {
		case "entity_id": {
			let r = e?.states[n];
			return {
				key: t,
				id: n,
				label: r ? Va(r) : n,
				secondary: r ? n : void 0,
				icon: r ? _o(r) : "mdi:shape-outline"
			};
		}
		case "device_id": {
			let r = e?.devices?.[n];
			return {
				key: t,
				id: n,
				label: Ua(r?.name_by_user, r?.name) ?? n,
				icon: "mdi:devices"
			};
		}
		case "area_id": return {
			key: t,
			id: n,
			label: Ua(e?.areas?.[n]?.name) ?? oo(n),
			icon: "mdi:texture-box"
		};
		case "floor_id": return {
			key: t,
			id: n,
			label: Ua(e?.floors?.[n]?.name) ?? oo(n),
			icon: "mdi:home-floor-1"
		};
		case "label_id": return {
			key: t,
			id: n,
			label: oo(n),
			icon: "mdi:label-outline"
		};
	}
}
function co(e) {
	let t = B(e.targetSelection);
	return io.flatMap((n) => (t[n] ?? []).map((t) => so(e.hass, n, t)));
}
function lo(e, t) {
	let n = !!(t.disableTargetPickerWhileLoading && t.loading);
	return E`
    <div
      class="source-chip target-chip ${e.key === "entity_id" ? "entity-source-chip" : "group-target-chip"}"
      data-target-type=${ao[e.key]}
      data-target-id=${e.id}
      title=${e.secondary ?? e.label}
    >
      <span class="source-chip-icon"><ha-icon .icon=${e.icon}></ha-icon></span>
      <span class="source-chip-label">${e.label}</span>
      <button
        class="source-chip-remove"
        ?disabled=${n}
        @click=${(n) => {
		n.preventDefault(), n.stopPropagation(), t.onTargetSelectionChanged?.(ka(t.targetSelection, e.key, e.id));
	}}
      >&#x2715;</button>
    </div>
  `;
}
function uo(e, t) {
	let n = co(e);
	if (n.length === 0 && t.length === 0) return O;
	let r = (t) => {
		let n = za(t);
		n && e.explicitTargetEntityIds?.includes(n.entityId) && e.onEntityActionsOpen?.(n.entityId, n.host, t) && (t.preventDefault(), t.stopPropagation());
	}, i = (e) => {
		let t = e.currentTarget && no.get(e.currentTarget);
		t?.timer !== void 0 && clearTimeout(t.timer);
	};
	return E`
    <div
      class="source-chip-row target-chip-row"
      @contextmenu=${r}
      @pointerdown=${(t) => {
		if (i(t), t.button !== 0 || t.pointerType === "mouse") return;
		let n = za(t), r = t.currentTarget;
		if (!r || !n || !e.explicitTargetEntityIds?.includes(n.entityId)) return;
		let a = {
			x: t.clientX,
			y: t.clientY,
			suppressClick: !1,
			timer: void 0
		};
		a.timer = setTimeout(() => {
			a.timer = void 0, n.host.isConnected && (a.suppressClick = e.onEntityActionsOpen?.(n.entityId, n.host, t) === !0, setTimeout(() => {
				a.suppressClick = !1;
			}, 1e3));
		}, 560), no.set(r, a);
	}}
      @pointermove=${(e) => {
		let t = e.currentTarget && no.get(e.currentTarget);
		t && (Math.abs(e.clientX - t.x) > 8 || Math.abs(e.clientY - t.y) > 8) && i(e);
	}}
      @pointerup=${i}
      @pointercancel=${i}
      @pointerleave=${i}
      @click=${{
		capture: !0,
		handleEvent(e) {
			let t = e.currentTarget && no.get(e.currentTarget);
			t?.suppressClick && (t.suppressClick = !1, e.preventDefault(), e.stopPropagation());
		}
	}}
    >
      ${n.map((t) => lo(t, e))}
      ${t.map((t) => vo(t, e))}
    </div>
  `;
}
function fo(e) {
	return E`
    <ha-target-picker
      class="target-picker"
      .hass=${e.hass}
      .value=${ro}
      .disabled=${!!(e.disableTargetPickerWhileLoading && e.loading)}
      @value-changed=${(t) => {
		let n = t.detail?.value, r = Oa(e.targetSelection, n);
		Aa(r, e.targetSelection) || e.onTargetSelectionChanged?.(r);
	}}
    ></ha-target-picker>
  `;
}
function po(e) {
	return E`
    <ha-generic-picker
      class="entity-trigger"
      .hass=${e.hass}
      .addButtonLabel=${z(e.hass, "add_target")}
      .value=${""}
      .getItems=${e.getItems}
      .emptyLabel=${""}
      .searchLabel=${z(e.hass, "search_entity")}
      .searchKeys=${Ra}
      @value-changed=${(t) => {
		let n = t.detail.value;
		n && e.onEntitySelected(n);
	}}
    ></ha-generic-picker>
  `;
}
function mo(e) {
	let t = z(e.hass, "add_target");
	return E`
    <ha-button
      class="entity-trigger entity-add-trigger"
      size="s"
      appearance="filled"
      @click=${e.onEntityPickerOpened}
    >
      <ha-icon icon="mdi:playlist-plus" slot="start"></ha-icon>
      ${t}
    </ha-button>
  `;
}
function ho(e) {
	let t = z(e.hass, "search_entity"), n = e.entitySearch ?? "", r = n.trim() ? e.getAdditionalItems(n).filter(go) : [];
	return E`
    <div class="entity-select-menu" ?open=${e.entityPickerOpen} @click=${(e) => e.stopPropagation()}>
      <input
        class="entity-browser-search-input"
        type="search"
        .value=${n}
        placeholder=${t}
        aria-label=${t}
        @input=${(t) => e.onEntitySearchChanged?.(t.target.value)}
        @click=${(e) => e.stopPropagation()}
        @keydown=${(e) => e.stopPropagation()}
      />
      ${r.length > 0 ? E`
        <div class="entity-select-results">
          ${r.map((t) => E`
            <button
              class="entity-select-result"
              @click=${() => {
		e.onEntitySearchChanged?.(""), e.onEntitySelected(t.id);
	}}
            >
              <span class="entity-browser-entry-label">${t.primary}</span>
              ${t.secondary ? E`<span class="entity-browser-entry-secondary">${t.secondary}</span>` : O}
            </button>
          `)}
        </div>
      ` : O}
    </div>
  `;
}
function go(e) {
	return Ba(e) && typeof e.id == "string" && typeof e.primary == "string";
}
function _o(e) {
	let t = e.attributes.icon;
	return typeof t == "string" && t ? t : {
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
	}[e.entity_id.split(".")[0]] ?? "mdi:bookmark";
}
function vo(e, t) {
	let n = Ao(e.id, t), r = Oo(e.id, t), i = e.kind === "entity_state", a = t.hass?.states[e.entityId], o = i ? "entity-source-chip" : "attr-source-chip", s = t.draggingSourceId === e.id, c = (e.kind === "entity_attribute" || e.kind === "entity_state") && r && !n, l, u, d = () => {
		l !== void 0 && (clearTimeout(l), l = void 0), u = void 0;
	}, f = (n) => {
		c && (n.preventDefault(), n.stopPropagation(), t.onSourceSettingsOpen(e, n));
	};
	return E`
    <div
      class="source-chip ${o}"
      data-source-id=${e.id}
      draggable=${r && !n}
      ?dragging=${s}
      @contextmenu=${f}
      @pointerdown=${(e) => {
		c && e.button === 0 && (u = {
			x: e.clientX,
			y: e.clientY
		}, l = setTimeout(() => {
			l = void 0, f(e);
		}, 560));
	}}
      @pointermove=${(e) => {
		u && (Math.abs(e.clientX - u.x) > 8 || Math.abs(e.clientY - u.y) > 8) && d();
	}}
      @pointerup=${d}
      @pointercancel=${d}
      @pointerleave=${d}
      @dragstart=${(i) => {
		d(), r && !n && t.onSourceDragStart(e.id, i);
	}}
      @dragend=${() => {
		d(), t.onSourceDragEnd();
	}}
      @dragover=${(i) => {
		r && !n && t.onSourceDragOver(e.id, i);
	}}
      @drop=${(n) => t.onSourceDrop(e.id, n)}
    >
      <span class="source-chip-icon">
        ${i && a ? E`<ha-icon .icon=${_o(a)}></ha-icon>` : E`<ha-icon .icon=${Co(e.valueType)}></ha-icon>`}
      </span>
      <span class="source-chip-label">${e.label}</span>
      ${n ? O : E`<button
            class="source-chip-remove"
            @click=${(n) => {
		n.preventDefault(), t.onSourceRemoved(e.id);
	}}
          >&#x2715;</button>`}
    </div>
  `;
}
function yo(e) {
	return e.sourceSettingsSourceId ? E`
    <div
      class="source-settings-popover"
      data-source-settings-popover
      @click=${(e) => e.stopPropagation()}
      @pointerdown=${(e) => e.stopPropagation()}
      @keydown=${(t) => {
		t.stopPropagation(), t.key === "Escape" && e.onSourceSettingsClose();
	}}
    >
      ${e.sourceSettingsNumeric ? bo(e, e.sourceSettingsDecimals, (t) => e.onSourceSettingsDecimalsChanged?.(t)) : O}
      <label class="source-settings-field">
        <span>${z(e.hass, "attribute_unit")}</span>
        <input
          class="source-settings-input"
          .value=${e.sourceSettingsUnit ?? ""}
          placeholder=${z(e.hass, "attribute_unit_placeholder")}
          @input=${(t) => e.onSourceSettingsUnitChanged(t.target.value)}
        />
      </label>
      <label class="source-settings-field">
        <span>${z(e.hass, "group")}</span>
        <input
          class="source-settings-input"
          .value=${e.sourceSettingsGroup ?? ""}
          placeholder=${z(e.hass, "group_placeholder")}
          @input=${(t) => e.onSourceSettingsGroupChanged(t.target.value)}
        />
      </label>
      <button class="source-settings-close" @click=${e.onSourceSettingsClose}>
        ${z(e.hass, "done")}
      </button>
    </div>
  ` : O;
}
function bo(e, t, n) {
	return E`
    <label class="source-settings-field">
      <span>${z(e.hass, "decimals")}</span>
      <input
        class="source-settings-input"
        type="number"
        min="0"
        max="20"
        step="1"
        .value=${t === void 0 ? "" : String(t)}
        placeholder=${z(e.hass, "attribute_unit_placeholder")}
        @change=${(e) => {
		let t = e.target;
		t.validity.valid && n(t.value);
	}}
      />
    </label>
  `;
}
function xo(e, t, n, r, i) {
	return E`
    <label class="source-settings-field">
      <span>${z(e.hass, t)}</span>
      <input
        class="source-settings-input"
        .value=${n ?? ""}
        placeholder=${z(e.hass, r)}
        @change=${(e) => i(e.target.value)}
      />
    </label>
  `;
}
function So(e) {
	let t = e.entityActionsEntityId;
	return t ? E`
    <div
      class="entity-actions-popover"
      data-entity-actions-popover
      role="menu"
      @click=${(e) => e.stopPropagation()}
      @pointerdown=${(e) => e.stopPropagation()}
      @keydown=${(t) => {
		t.stopPropagation(), t.key === "Escape" && e.onEntityActionsClose?.();
	}}
    >
      ${e.hass?.states[t] && qt(e.hass.states[t])?.valueType === "number" && e.onEntityDecimalsChanged ? E`
            ${bo(e, e.entityActionsDecimals, (n) => e.onEntityDecimalsChanged?.(t, n))}
            ${xo(e, "attribute_unit", e.entityActionsUnit, "attribute_unit_placeholder", (n) => e.onEntityUnitChanged?.(t, n))}
            ${xo(e, "group", e.entityActionsGroup, "group_placeholder", (n) => e.onEntityGroupChanged?.(t, n))}
          ` : O}
      <button
        class="entity-actions-item"
        role="menuitem"
        @click=${() => e.onEntityAttributesSelect?.(t)}
      >
        ${z(e.hass, "select_attributes")}
      </button>
      <button class="entity-actions-item" @click=${e.onEntityActionsClose}>${z(e.hass, "done")}</button>
    </div>
  ` : O;
}
function Co(e) {
	switch (e) {
		case "number": return "mdi:chart-line";
		case "string": return "mdi:text";
		case "boolean": return "mdi:toggle-switch";
		default: return "mdi:code-tags";
	}
}
function wo(e) {
	let t = e.selectedEntityId && e.hass ? e.hass.states[e.selectedEntityId] : void 0, n = e.path, r = t ? (() => {
		if (n.length === 0) return t.attributes;
		let e = t.attributes;
		for (let t of n) {
			if (!Ba(e)) return;
			e = e[t];
		}
		return e;
	})() : void 0;
	return E`
    <div class="entity-browser">
      ${To(t, e)}
      <div class="entity-browser-list">
        ${t ? Eo(t, n, Ba(r) ? r : {}, e) : E`<div class="entity-browser-empty">${z(e.hass, "no_entity_selected")}</div>`}
      </div>
    </div>
  `;
}
function To(e, t) {
	return !e || t.path.length === 0 ? E`` : E`
    <div class="entity-breadcrumb">
      ${t.path.map((e, n) => E`
          ${n > 0 ? E`<span class="entity-breadcrumb-sep">/</span>` : O}
          <button class="entity-crumb" @click=${() => t.onBreadcrumbClick(t.path.slice(0, n + 1))}>${e}</button>
        `)}
    </div>
  `;
}
function Eo(e, t, n, r) {
	let i = Object.entries(n).sort(([e], [t]) => e.localeCompare(t)), a = i.some(([n, r]) => Ba(r) ? !0 : Kt(r) !== void 0 && !!Jt(e, [...t, n]));
	return E`
    <div class="entity-browser-entries">
      ${t.length > 0 ? E`
            <div class="entity-browser-back" @click=${() => r.onBreadcrumbClick(t.slice(0, -1))}>
              &#x2190; ${z(r.hass, "back")}
            </div>
          ` : E`
            ${Fo(e, r)}
            ${a ? E`
                  <div class="entity-browser-section-title">${z(r.hass, "attributes")}</div>
                  ${Do(r)}
                ` : O}
          `}
      ${t.length === 0 && r.attributeSearch.trim() ? Ro(e, r) : i.map(([n, i]) => Io(e, n, i, t, r))}
    </div>
  `;
}
function Do(e) {
	let t = z(e.hass, "search_attributes");
	return E`
    <div class="entity-browser-search">
      <input
        class="entity-browser-search-input"
        type="search"
        .value=${e.attributeSearch}
        placeholder=${t}
        aria-label=${t}
        @input=${(t) => e.onAttributeSearchChanged(t.target.value)}
        @click=${(e) => e.stopPropagation()}
        @keydown=${(e) => e.stopPropagation()}
      />
    </div>
  `;
}
function Oo(e, t) {
	return t.selectedSources.some((t) => t.id === e);
}
function ko(e, t) {
	return (t.resolved?.series ?? []).some((t) => t.id === e);
}
function Ao(e, t) {
	return (t.resolved?.series ?? []).some((t) => t.id === e && t.forced !== !1);
}
function jo(e) {
	return {
		id: e.id,
		kind: e.attribute ? "entity_attribute" : "entity_state",
		entityId: e.entity,
		label: e.label,
		path: e.attribute,
		valueType: e.valueType,
		unit: e.unit,
		scalePreference: e.scalePreference
	};
}
function Mo(e) {
	let t = [...(e.resolved?.series ?? []).filter((e) => e.forced === !1).map(jo), ...e.selectedSources.filter((e) => e.kind === "entity_attribute")], n = /* @__PURE__ */ new Set();
	return t.filter((e) => !n.has(e.id) && (n.add(e.id), !0));
}
function No(e, t) {
	if (t.targetEntityIds?.includes(e)) return !0;
	let n = t.selectedSources.some((t) => t.entityId === e), r = (t.resolved?.series ?? []).some((t) => t.entity === e);
	return n || r;
}
function Po(e, t) {
	if (!e.entity_id.startsWith("climate.")) return !1;
	let n = t.selectedSources.some((t) => t.entityId.startsWith("climate.") && t.entityId !== e.entity_id), r = (t.resolved?.series ?? []).some((t) => t.entity.startsWith("climate.") && t.entity !== e.entity_id);
	return n || r;
}
function Fo(e, t) {
	let n = qt(e);
	return n ? Po(e, t) ? E`
      <div class="entity-browser-entity entity-browser-entity--disabled">
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : t.explicitTargetEntityIds?.includes(e.entity_id) ? E`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => t.onEntityStateRemoved?.(e.entity_id)}>
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : t.targetEntityIds?.includes(e.entity_id) ? E`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--forced">
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : Oo(n.id, t) ? E`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => t.onSourceRemoved(n.id)}>
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : ko(n.id, t) ? Ao(n.id, t) ? E`
      <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--forced">
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : E`
        <div class="entity-browser-entity entity-browser-entity--present entity-browser-entity--removable" @click=${() => t.onSourceRemoved(n.id)}>
          <span class="entity-browser-entry-label">${e.entity_id}</span>
        </div>
      ` : No(e.entity_id, t) ? E`
      <div class="entity-browser-entity entity-browser-entity--disabled">
        <span class="entity-browser-entry-label">${e.entity_id}</span>
      </div>
    ` : E`
    <div class="entity-browser-entity" @click=${() => t.onEntityStateAdded ? t.onEntityStateAdded(e.entity_id) : t.onSourceAdded(n)}>
      <span class="entity-browser-entry-label">${e.entity_id}</span>
    </div>
  ` : O;
}
function Io(e, t, n, r, i) {
	if (Ba(n)) return E`
      <div class="entity-browser-entry" @click=${() => i.onBreadcrumbClick([...r, t])}>
        <span class="entity-browser-entry-label">${t}</span>
        <span class="entity-browser-entry-arrow">&#x203A;</span>
      </div>
    `;
	let a = Kt(n), o = [...r, t];
	if (!a) return O;
	let s = Jt(e, o);
	return s ? Lo({
		label: t,
		source: s,
		type: a,
		opts: i
	}) : O;
}
function Lo(e) {
	let { label: t, source: n, type: r, opts: i, secondary: a } = e, o = E`
    <span class="entity-browser-entry-text">
      <span class="entity-browser-entry-label">${t}</span>
      ${a ? E`<span class="entity-browser-entry-secondary">${a}</span>` : O}
    </span>
    <span class="entity-browser-entry-type">${r}</span>
  `;
	return Oo(n.id, i) ? E`
      <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--removable" @click=${() => i.onSourceRemoved(n.id)}>
        ${o}
      </div>
    ` : ko(n.id, i) ? Ao(n.id, i) ? E`
      <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--forced">
        ${o}
      </div>
    ` : E`
        <div class="entity-browser-entry entity-browser-entry--present entity-browser-entry--removable" @click=${() => i.onSourceRemoved(n.id)}>
          ${o}
        </div>
      ` : E`
    <div class="entity-browser-entry" @click=${() => i.onSourceAdded(n)}>
      ${o}
    </div>
  `;
}
function Ro(e, t) {
	let n = zo(e, e.attributes, t.attributeSearch), r = n.slice(0, Ia);
	return r.length === 0 ? E`<div class="entity-browser-search-empty">${z(t.hass, "no_matching_attributes")}</div>` : E`
    <div class="entity-browser-search-results">
      ${r.map((e) => Lo({
		label: e.key,
		source: e.source,
		type: e.valueType,
		opts: t,
		secondary: e.dottedPath
	}))}
      ${n.length > r.length ? E`<div class="entity-browser-search-count">${z(t.hass, "attribute_results_limited")}</div>` : O}
    </div>
  `;
}
function zo(e, t, n) {
	let r = n.trim().toLocaleLowerCase();
	if (!r) return [];
	let i = [], a = (t, n, o) => {
		if (!(o > Fa)) for (let [s, c] of Object.entries(t)) {
			let t = [...n, s];
			if (Ba(c)) {
				a(c, t, o + 1);
				continue;
			}
			let l = Kt(c), u = l ? Jt(e, t) : void 0;
			l && u && Bo(t, c).includes(r) && i.push({
				key: s,
				dottedPath: t.join("."),
				valueType: l,
				source: u
			});
		}
	};
	return a(t, [], 0), i.sort((e, t) => {
		let n = Vo(e, r), i = Vo(t, r);
		return n === i ? e.dottedPath.length === t.dottedPath.length ? e.dottedPath.localeCompare(t.dottedPath) : e.dottedPath.length - t.dottedPath.length : n - i;
	});
}
function Bo(e, t) {
	let n = typeof t == "string" || typeof t == "number" || typeof t == "boolean" ? String(t) : "";
	return [
		...e,
		e.join("."),
		n
	].join(" ").toLocaleLowerCase();
}
function Vo(e, t) {
	let n = e.key.toLocaleLowerCase(), r = e.dottedPath.toLocaleLowerCase();
	return n.startsWith(t) ? 0 : r.startsWith(t) ? 1 : n.includes(t) ? 2 : r.includes(t) ? 3 : 4;
}
function Ho(e) {
	return Array.isArray(e) ? e.join(".") : e;
}
function Uo(e) {
	let t = Ho(e.attribute);
	return t ? `attr:${e.entity}:${t}` : `state:${e.entity}`;
}
function Wo(e) {
	return {
		...e,
		...Array.isArray(e.attribute) ? { attribute: [...e.attribute] } : {}
	};
}
function Go(e) {
	let t = e.scalePreference === "primary" || e.scalePreference === "secondary" ? e.scalePreference : void 0, n = e.group ?? e.scaleGroup;
	return {
		entity: e.entityId,
		...e.kind === "entity_attribute" && e.path?.length ? { attribute: e.path.join(".") } : {},
		forced: !0,
		label: e.label,
		...e.unit === void 0 ? {} : { unit: e.unit },
		...si(e.decimals) === void 0 ? {} : { decimals: e.decimals },
		..._t(e.multiplier) === void 0 ? {} : { multiplier: e.multiplier },
		...n === void 0 ? {} : { group: n },
		...t ? { scalePreference: t } : {}
	};
}
function Ko(e) {
	let t = e.config?.series?.length ? e.config.series.map(Wo) : (e.config?.defaultEntities?.length ? e.config.defaultEntities : e.entities ?? []).map((e) => ({
		entity: e,
		forced: !0
	})), n = new Set(e.removedConfigSourceIds), r = [
		...t.filter((e) => !n.has(Uo(e))),
		...e.targetSources.map(Go),
		...e.selectedSources.map(Go),
		...e.pendingSources.map(Go)
	], i = /* @__PURE__ */ new Set(), a = [];
	for (let t of r) {
		let n = Uo(t);
		if (i.has(n)) continue;
		i.add(n);
		let r = Wo(t), o = e.scalePreferences[n], s = o === "primary" || o === "secondary" ? o : r.scalePreference;
		s === "primary" || s === "secondary" ? r.scalePreference = s : delete r.scalePreference, a.push(r);
	}
	return a;
}
function qo(e, t) {
	let n = e.start.getTime(), r = Math.min(e.end.getTime(), t);
	return Number.isFinite(n) && Number.isFinite(r) && r > n ? {
		start: new Date(n),
		end: new Date(r)
	} : void 0;
}
function Jo(e) {
	let t = typeof e.hours == "number" && Number.isFinite(e.hours) && e.hours > 0 ? e.hours : 24;
	if (e.rollingRelativeRange && !e.viewRangeZoomed) return {
		mode: "relative",
		hours: t
	};
	let n = e.now ?? Date.now(), r = qo(e.viewRange, n) ?? qo(e.loadedRange, n) ?? {
		start: /* @__PURE__ */ new Date(n - 864e5),
		end: new Date(n)
	};
	return {
		mode: "absolute",
		startDate: r.start,
		endDate: r.end
	};
}
function Yo(e) {
	return e === "stair" || e === "line" || e === "column" ? e : void 0;
}
function Xo(e) {
	return {
		series: Ko(e),
		range: Jo(e),
		lineMode: Yo(e.runtimeLineMode) ?? Yo(e.config?.lineMode) ?? Yo(e.lineMode) ?? "stair",
		importedData: e.importedData
	};
}
function H(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
var Zo = 60, Qo = 1e3, $o = 24, es = 28, ts = 720, ns = 1e3, rs = 18, is = 44, as = 12, os = 14, ss = .0025, cs = .012, ls = 48, us = .5, ds = 2, fs = 6, ps = 10, ms = 24, hs = 5, gs = .1, _s = 10, vs = 1.15, ys = 48, bs = .34, xs = .72, Ss = 720, Cs = 2, ws = 46, Ts = 22, Es = [
	"current_temperature",
	"temperature",
	"hvac_action"
], Ds = /* @__PURE__ */ new Set(["current_temperature", "temperature"]), Os = 5, ks = "haBetterHistory", As = 50;
function js(e) {
	let t = 0;
	for (let n of e) t += n >= "0" && n <= "9" ? 6.2 : n === "." || n === "," ? 3.2 : n === "-" ? 4 : 6.2;
	return Math.ceil(t);
}
function Ms(e, t = 0) {
	let n = Math.max(0, ...e.map((e) => js(e.value))), r = t > 0 ? t * 10 : 0, i = Math.max(n, r);
	return i > 0 ? i + Os : 0;
}
function Ns(e) {
	return Bn(e);
}
function Ps(e) {
	let t = e?.trim();
	if (!t || !/^\d+$/.test(t)) return;
	let n = Number(t);
	return Number.isSafeInteger(n) && n > 0 ? n : void 0;
}
function Fs(e) {
	return e.group ?? e.scaleGroup;
}
function Is(e) {
	return e.id.startsWith("attr:climate.") && (e.id.endsWith(":current_temperature") || e.id.endsWith(":temperature"));
}
function Ls(e) {
	return e.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && P(e.unit))?.unit ?? e.find((e) => e.unit && P(e.unit))?.unit;
}
function Rs(e) {
	let t = Ls(e);
	return t ? e.map((e) => {
		let n = zn(e.unit, t) || e.unit === void 0 && Is(e) ? t : e.unit;
		return n === e.unit ? e : {
			...e,
			unit: n
		};
	}) : e;
}
var U = class extends Ie {
	constructor(...e) {
		super(...e), this._targetSettings = {}, this.hours = 24, this.showDatePicker = !1, this.showEntityPicker = !1, this.showImportButton = !1, this.showExportButton = !0, this.showTimeRangeSelector = !0, this.showLineModeButtons = !0, this.showLegend = !0, this.showTooltip = !0, this.showGrid = !0, this.showScale = !0, this.autoScaleSplit = !0, this.showControls = !0, this.debugPerformance = !1, this.toolsOpen = !1, this._hiddenSeriesIds = [], this._liveNow = Date.now(), this._datePickerReady = !1, this._entityComponentsReady = !1, this._targetPickerReady = !1, this._targetPickerLoadComplete = !1, this._attributeMenuOpen = !1, this._attributeSearch = "", this._path = [], this._selectedSources = [], this._selectedTargets = {}, this._removedConfigSourceIds = [], this._scalePreferences = {}, this._customEntityIds = [], this._entityPickerOpen = !1, this._datePickerOpen = !1, this._pendingAddedSources = [], this._data = new Tn(this), this._tooltip = new Ci(this), this._browserHistoryInstanceId = `hbh-${Math.random().toString(36).slice(2)}`, this._prevClipX = /* @__PURE__ */ new Map(), this._prevStartTime = 0, this._prevEndTime = 0, this._prevContainerWidth = 0, this._wasLoading = !1, this._suppressLineAnimation = !1, this._suppressLiveRangeAnimation = !1, this._dragDropCommitted = !1, this._lastPickerOverlayOpen = !1, this._lastPointerDownInside = !1, this._syncingBrowserHistory = !1, this._datePickerHistoryClosing = !1, this._selectingEntityForAttributeMenu = !1, this._importedSeriesMeta = /* @__PURE__ */ new Map(), this._importedSources = [], this._importedDataActive = !1, this._containerWidth = 0, this._chartSurfaceHeight = 0, this._chartSurfaceConstrained = !1, this._surfaceHeaderContentHeight = 0, this._lastContentHeight = 0, this._graphTouchPointers = /* @__PURE__ */ new Map(), this._handleBrowserPopState = (e) => {
			let t = this._browserHistoryEntry(e.state);
			this._datePickerHistoryClosing = !1, this._syncingBrowserHistory = !0;
			try {
				if (!t) {
					this._closeBrowserHistoryOverlays();
					return;
				}
				this._openBrowserHistoryLayer(t.layer);
			} finally {
				this._syncingBrowserHistory = !1;
			}
		}, this._lastFetchKey = "", this._lastFetchSources = [], this._lastHassResolveTime = 0, this._getEntityPickerItems = () => qa(this.hass), this._getAdditionalEntityPickerItems = (e) => {
			if (!this.hass || !e?.trim()) return [];
			let t = new Set(this._pickerEntities().map((e) => e.entity_id));
			return Za(qa(this.hass, Object.values(this.hass.states).filter((e) => e !== void 0).filter((e) => !t.has(e.entity_id))), e);
		}, this._handleDocumentPointerDown = (e) => {
			this._lastPointerDownInside = this._isEventInsideAttributeOverlay(e), (this._attributeMenuOpen || this._sourceSettingsSourceId || this._entityActionsEntityId) && (this._lastPointerDownInside || (e.stopPropagation(), e.stopImmediatePropagation()));
		}, this._handleDocumentClick = (e) => {
			if (!this._attributeMenuOpen && !this._sourceSettingsSourceId && !this._entityActionsEntityId) {
				this._lastPointerDownInside = !1;
				return;
			}
			let t = this._lastPointerDownInside;
			this._lastPointerDownInside = !1, t || this._isEventInsideAttributeOverlay(e) || (this._entityActionsEntityId ? (e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), this._closeEntityActions()) : this._sourceSettingsSourceId ? (e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), this._sourceSettingsSourceId = void 0) : (e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), this._closeAttributeMenu()));
		};
	}
	static {
		this.styles = aa;
	}
	getRuntimeConfigSnapshot() {
		return Xo({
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
		super.connectedCallback(), ca().catch(() => void 0), document.addEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.addEventListener("click", this._handleDocumentClick, !0), window.addEventListener("popstate", this._handleBrowserPopState), this._resizeObserver = new ResizeObserver((e) => {
			for (let t of e) if (t.target === this) {
				let e = Math.round(t.contentRect.width);
				e !== this._containerWidth && (this._containerWidth = e);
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
		let t = Math.round(e), n = this._observedChartSurface?.querySelector(".chart-graphs"), r = n ? Math.round(n.offsetHeight) : 0;
		if (this._measureGraphLayout(n ?? void 0, r), this._lastContentHeight > 0 && r > 0 && r === this._lastContentHeight && Math.abs(t - this._chartSurfaceHeight) > Cs) return;
		this._lastContentHeight = r;
		let i = r < t - Cs || t < r - Cs, a = t < this._chartSurfaceHeight - Cs, o = this._graphGroupRenderCache?.graphHeight ?? 180, s = this._chartSurfaceConstrained && o !== 180;
		i || a || s ? (this._chartSurfaceHeight !== t && (this._chartSurfaceHeight = t), this._chartSurfaceConstrained ||= !0, this._syncSurfaceHeaderOffset(this._surfaceHeaderContentHeight)) : (this._chartSurfaceHeight !== 0 && (this._chartSurfaceHeight = 0), this._chartSurfaceConstrained &&= !1);
	}
	_observeSurfaceHeader() {
		let e = this.renderRoot.querySelector(".surface-header");
		e !== this._observedSurfaceHeader && (this._surfaceHeaderObserver && this._observedSurfaceHeader && this._surfaceHeaderObserver.unobserve(this._observedSurfaceHeader), this._observedSurfaceHeader && !e && (this._surfaceHeaderContentHeight = 0, this._syncSurfaceHeaderOffset(0)), this._observedSurfaceHeader = e ?? void 0, e && (this._surfaceHeaderObserver ||= new ResizeObserver((e) => {
			for (let t of e) this._surfaceHeaderContentHeight = t.contentRect.height, this._syncSurfaceHeaderOffset(t.contentRect.height);
		}), this._surfaceHeaderObserver.observe(e)));
	}
	_measureGraphLayout(e, t) {
		if (!e || t <= 0) return;
		let n = e.querySelectorAll(".graph-section").length, r = this._graphGroupRenderCache?.graphHeight;
		if (n <= 0 || r === void 0) return;
		let i = Math.max(0, t - n * r);
		this._measuredGraphLayout = {
			graphCount: n,
			graphHeight: r,
			overheadHeight: i
		};
	}
	_syncSurfaceHeaderOffset(e) {
		let t = this.renderRoot.querySelector(".chart-surface");
		if (!t) return;
		if (e <= 0) {
			t.style.getPropertyValue("--better-history-surface-header-offset") && t.style.removeProperty("--better-history-surface-header-offset");
			return;
		}
		let n = t.querySelector(".chart-graphs"), r = Math.round(t.getBoundingClientRect().height), i = n ? Math.round(n.offsetHeight) : 0, a = i > r - Cs, o = Math.max(0, (r - i) / 2), s = e + 10 - o, c = t.style.getPropertyValue("--better-history-surface-header-offset"), l = c !== "";
		if (this._chartSurfaceConstrained || a) {
			let r = Math.ceil(e + 10);
			if (c === `${r}px`) return;
			this._lastContentHeight = n ? Math.round(n.offsetHeight) : 0, t.style.setProperty("--better-history-surface-header-offset", `${r}px`);
			return;
		}
		if (s <= 0) {
			if (!l || s > -2) return;
			this._lastContentHeight = n ? Math.round(n.offsetHeight) : 0, t.style.removeProperty("--better-history-surface-header-offset");
			return;
		}
		let u = Math.ceil(2 * s);
		c !== `${u}px` && (this._lastContentHeight = n ? Math.round(n.offsetHeight) : 0, t.style.setProperty("--better-history-surface-header-offset", `${u}px`));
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
			let e = this._effectiveEndDate().getTime(), t = !this._viewEnd || Math.abs(this._viewEnd.getTime() - e) <= Qo * 2, n = Date.now();
			this._liveNow = n, t && (this._viewEnd = new Date(n));
		}, Qo);
	}
	_stopLiveClock() {
		this._liveNowTimer !== void 0 && (clearInterval(this._liveNowTimer), this._liveNowTimer = void 0);
	}
	_browserHistoryEntry(e = window.history.state) {
		let t = typeof e == "object" && e ? e[ks] : void 0;
		if (typeof t != "object" || !t) return;
		let n = t;
		if (n.instanceId === this._browserHistoryInstanceId && (n.layer === "date-picker" || n.layer === "target-picker" || n.layer === "attribute-picker")) return {
			instanceId: n.instanceId,
			layer: n.layer
		};
	}
	_browserHistoryState(e) {
		return {
			...typeof window.history.state == "object" && window.history.state !== null ? window.history.state : {},
			[ks]: {
				instanceId: this._browserHistoryInstanceId,
				layer: e
			}
		};
	}
	_pushBrowserHistoryLayer(e) {
		this._syncingBrowserHistory || this._browserHistoryEntry()?.layer !== e && (Sa() || window.history.pushState(this._browserHistoryState(e), "", window.location.href));
	}
	_replaceBrowserHistoryLayer(e) {
		this._syncingBrowserHistory || Sa() || window.history.replaceState(this._browserHistoryState(e), "", window.location.href);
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
		let e = this._resolved?.startDate ?? this._effectiveStartDate(), t = this._rangeExtendsFuture() ? this._effectiveEndDate() : this._resolved?.endDate ?? this._effectiveEndDate(), n = this._viewStart && this._viewStart.getTime() >= e.getTime() ? this._viewStart : e, r = this._viewEnd && this._viewEnd.getTime() <= t.getTime() ? this._viewEnd : t;
		if (r.getTime() <= n.getTime()) return {
			start: e,
			end: t
		};
		let i = this._minViewSpanMs();
		if (r.getTime() - n.getTime() >= i) return {
			start: n,
			end: r
		};
		let a = e.getTime(), o = t.getTime(), s = Math.min(Math.max(n.getTime(), a), o - i);
		return {
			start: new Date(s),
			end: new Date(s + i)
		};
	}
	_pickerEntities() {
		return this.hass ? [...this.config?.defaultEntities ?? [], ...this._customEntityIds].filter((e) => typeof e == "string" && e !== "").filter((e, t, n) => n.indexOf(e) === t).map((e) => this.hass?.states[e]).filter((e) => e !== void 0) : [];
	}
	_fetchSources() {
		let e = [], t = /* @__PURE__ */ new Set();
		if (this._resolved && !this._importedDataActive) for (let n of this._activeResolvedSeries()) t.has(n.id) || (t.add(n.id), e.push(Oi(n)));
		let n = this._importedDataActive ? this._importedSources : [...this._targetSources(), ...this._selectedSources];
		for (let r of n) for (let n of this._expandedSelectedSources(r)) t.has(n.id) || (t.add(n.id), e.push(n));
		return e;
	}
	_selectedSourcesForDisplay() {
		let e = /* @__PURE__ */ new Set(), t = [], n = this._importedDataActive ? this._importedSources : [
			...this._targetSources(),
			...this._selectedSources,
			...this._pendingAddedSources
		];
		for (let r of n) e.has(r.id) || (e.add(r.id), t.push(r));
		return t;
	}
	_targetEntityIds() {
		return this.hass ? Na(this.hass, this._selectedTargets) : [];
	}
	_targetSources() {
		return this.hass ? Pa(this.hass, this._selectedTargets).map((e) => {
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
		let t = new Set(e.series.filter((e) => e.forced === !1).map((e) => e.id)), n = this._removedConfigSourceIds.filter((e) => t.has(e));
		n.length !== this._removedConfigSourceIds.length && (this._removedConfigSourceIds = n);
	}
	_resolvedTemperatureUnit() {
		return this._resolved?.series.find((e) => e.scaleGroupKey === "group:temperature" && e.unit && P(e.unit))?.unit;
	}
	_resolvedSourceValueTypePromotionPending() {
		if (!this.hass || this._importedDataActive) return !1;
		let e = new Set(this._activeResolvedSeries().map((e) => e.id));
		return this._lastFetchSources.some((t) => {
			if (!e.has(t.id) || t.valueType !== "string") return !1;
			let n = this.hass?.states[t.entityId];
			if (!n) return !1;
			let r = t.kind === "entity_attribute" ? Jt(n, t.path ?? []) : qt(n);
			return r !== void 0 && r.valueType !== "string";
		});
	}
	willUpdate(e) {
		this._data.debugPerformance = this.debugPerformance || this.config?.debugPerformance === !0;
		let t = this._usesRollingRelativeRange(), n = this._effectiveDateRange(), r = n.start.getTime(), i = n.end.getTime(), a = this._rangeExtendsFuture();
		this._syncLiveClock(), e.has("hass") && (a || t) && this._data.updateLivePoints(this.hass, this._lastFetchSources, new Date(r), new Date(i));
		let o = r !== this._prevStartTime || i !== this._prevEndTime, s = this._containerWidth !== this._prevContainerWidth, c = e.has("_rangeStart") || e.has("_rangeEnd") || e.has("startDate") || e.has("endDate") || e.has("config") || e.has("hours"), l = (a || t) && o && !s && !c;
		this._suppressLiveRangeAnimation = l, (o || s) && (l || this._prevClipX.clear(), this._prevStartTime = r, this._prevEndTime = i, this._prevContainerWidth = this._containerWidth), this._data.loading && this._data.series.length === 0 && this._prevClipX.clear();
		let u = /* @__PURE__ */ "_rangeStart._rangeEnd._selectedSources._selectedTargets._removedConfigSourceIds._scalePreferences.hass.config.entities.hours.startDate.endDate.showDatePicker.showEntityPicker.showLegend.showTooltip.showGrid.showScale.autoScaleSplit.width.height.lineMode.lineWidth.backgroundColor.graphTitle.titleFontFamily.titleFontSize.titleColor.language.debugPerformance.attributeUnits._runtimeLineMode".split(".");
		if (u.some((t) => e.has(t))) {
			let r = !u.some((t) => t !== "hass" && e.has(t));
			if ((e.has("config") || e.has("entities")) && (this._importedDataActive = !1, this._importedSeriesMeta.clear(), this._importedSources = []), r) {
				let e = Math.floor(Date.now() / 1e3) * 1e3, n = this._resolvedSourceValueTypePromotionPending();
				if ((a || t) && this._lastFetchKey && (this._lastHassResolveTime = e, !t && !n) || !t && e === this._lastHassResolveTime && this._lastFetchKey && !n) return;
				this._lastHassResolveTime = e;
			}
			let i = na({
				config: this.config,
				entities: this.entities,
				hours: this.hours,
				startDate: n.start,
				endDate: n.end,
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
			this._reconcileRemovedConfigSourceIds(i), this._resolved = i, this._rangeStart || this._rangeEnd || t || (this._rangeStart = i.startDate, this._rangeEnd = i.endDate), this._viewStart || this._viewEnd || t || (this._viewStart = i.startDate, this._viewEnd = i.endDate);
			let o = this._fetchSources(), s = yt(o), c = t ? `${s}|rolling|${this._relativeRangeMs()}` : `${s}|${i.startDate.getTime()}|${i.endDate.getTime()}`;
			if (c !== this._lastFetchKey) {
				let e = s === yt(this._lastFetchSources) && this._lastFetchKey !== "";
				if (this._lastFetchSources.length > 0 && !e) {
					let e = new Set(this._lastFetchSources.map((e) => e.id)), t = new Set(o.map((e) => e.id)), n = o.filter((t) => !e.has(t.id)), r = this._lastFetchSources.filter((e) => !t.has(e.id)).map((e) => e.id);
					n.length > 0 && r.length === 0 ? (this._lastFetchKey = c, this._lastFetchSources = o, this._data.addSources(this.hass, n, i.startDate, i.endDate)) : r.length > 0 && n.length === 0 ? (this._lastFetchKey = c, this._lastFetchSources = o, this._data.removeSources(r)) : (this._lastFetchKey = c, this._lastFetchSources = o, this._data.fetch(this.hass, o, i.startDate, i.endDate));
				} else this._lastFetchKey = c, this._lastFetchSources = o, this._data.fetch(this.hass, o, i.startDate, i.endDate);
			}
			i.showDatePicker && !this._datePickerReady && ya().then(() => {
				this._datePickerReady = va();
			}), i.showEntityPicker && !this._entityComponentsReady && $a().then(() => {
				this._entityComponentsReady = eo();
			}), i.showEntityPicker && !this._targetPickerReady && ma().then((e) => {
				this._targetPickerReady = e && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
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
	_pickScaleGroup(e, t, n) {
		if (e.valueType !== "number") return `series:${e.id}`;
		let r = Fs(e);
		if (r) {
			let e = Ps(r);
			if (e !== void 0) {
				let r = (n ?? this._scaleGraphKeys(t))[e - 1];
				if (r) return r;
			}
			return `group:${r}`;
		}
		let i = e.entityId.startsWith("climate.") && e.path?.length === 1 && Ds.has(e.path[0]);
		if (e.unit) {
			let n = t.find((t) => t.valueType === "number" && (t.unit === e.unit || zn(t.unit, e.unit)));
			if (n) return n.scaleGroupKey;
			let r = this._resolved?.series.find((t) => t.valueType === "number" && (t.unit === e.unit || zn(t.unit, e.unit)));
			if (r) return r.scaleGroupKey;
			let i = this._resolved?.series.find((e) => e.scaleGroupKey === "group:temperature");
			if (i && P(e.unit)) return i.scaleGroupKey;
			let a = t.find((e) => e.scaleGroupKey === "group:temperature");
			if (a && P(e.unit)) return a.scaleGroupKey;
		}
		if (i) {
			let e = t.find((e) => e.valueType === "number" && e.unit !== void 0 && P(e.unit));
			return e ? e.scaleGroupKey : "group:temperature";
		}
		return e.unit ? `unit:${e.unit}` : `series:${e.id}`;
	}
	_scaleGraphKeys(e) {
		return [...new Set(e.filter((e) => e.valueType === "number" || e.valueType === "boolean").map((e) => e.valueType === "boolean" ? "group:boolean" : e.scaleGroupKey))];
	}
	_usesScaleGraphAlias(e) {
		return e.valueType === "number" && Ps(Fs(e)) !== void 0;
	}
	_renderSeriesFromSource(e, t, n, r, i = e.unit) {
		let a = e.entityId.startsWith("climate.") && e.path?.length === 1 ? e.path[0] : void 0, o = this._importedSeriesMeta.get(e.id);
		return {
			id: e.id,
			entity: e.entityId,
			label: e.label,
			color: o?.color ?? (a ? Dn[a] : void 0) ?? jn(r),
			unit: i,
			decimals: e.decimals,
			scaleGroupKey: n,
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
	_unitForScaleGroup(e, t, n) {
		if (!e.unit || !P(e.unit)) return e.unit;
		let r = n.find((n) => n.scaleGroupKey === t && zn(n.unit, e.unit));
		return r?.unit ? r.unit : this._activeResolvedSeries().find((n) => n.scaleGroupKey === t && zn(n.unit, e.unit))?.unit ?? e.unit;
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
		return e && e.length > 0 ? e.every((e) => e.lineMode != null) : !1;
	}
	_showLineModeButtons() {
		return !this._allSeriesHaveExplicitLineMode() && this.config?.showLineModeButtons !== !1 && this.showLineModeButtons;
	}
	_hasForcedConfigSeries() {
		return this._activeResolvedSeries().some((e) => e.forced !== !1);
	}
	_buildRenderSeries() {
		if (!this._resolved && !this._importedDataActive) return [];
		let e = this._importedDataActive ? [] : this._activeResolvedSeries().flatMap((e) => {
			let t = this._data.series.find((t) => t.source.id === e.id);
			return [{
				id: e.id,
				entity: e.entity,
				label: e.label,
				color: e.color,
				unit: e.unit,
				decimals: e.decimals,
				scaleGroupKey: e.scaleGroupKey,
				scaleMode: e.scaleMode,
				scaleMin: e.scaleMin,
				scaleMax: e.scaleMax,
				scalePreference: this._effectiveScalePreference(e.id, e.scalePreference),
				lineMode: this._runtimeLineMode ?? e.lineMode,
				lineWidth: e.lineWidth,
				showPoints: e.showPoints,
				pointRadius: e.pointRadius,
				valueType: e.valueType,
				points: t?.points ?? []
			}];
		}), t = [], n = new Set(e.map((e) => e.id));
		for (let e of this._selectedSourcesForDisplay()) for (let r of this._expandedSelectedSources(e)) {
			if (n.has(r.id)) continue;
			let e = this._data.series.find((e) => e.source.id === r.id);
			n.add(r.id), t.push({
				source: r,
				fetched: e
			});
		}
		let r = [...e], i = /* @__PURE__ */ new Map();
		for (let { source: e, fetched: n } of t) {
			if (this._usesScaleGraphAlias(e)) continue;
			let t = this._pickScaleGroup(e, r), a = this._unitForScaleGroup(e, t, r);
			i.set(e.id, {
				scaleGroupKey: t,
				unit: a
			}), r.push(this._renderSeriesFromSource(e, n, t, r.length, a));
		}
		let a = this._scaleGraphKeys(r);
		for (let { source: n, fetched: o } of t) {
			let t = i.get(n.id), s = t?.scaleGroupKey ?? this._pickScaleGroup(n, e, a);
			e.push(this._renderSeriesFromSource(n, o, s, e.length, t?.unit ?? this._unitForScaleGroup(n, s, r)));
		}
		return Rs(e);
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
			Fs(e) ?? "",
			this._effectiveScalePreference(e.id, e.scalePreference),
			e.valueType,
			this._defaultLineMode(),
			this._defaultLineWidth(),
			!1,
			ji
		].join("~"))].join("|");
	}
	_chartData() {
		let e = this._hiddenSeriesIds.join("|"), t = this._chartSourceKey(), n = this._chartRenderCache, r = this._effectiveViewRange(), i = r.start.getTime(), a = r.end.getTime(), o = this._containerWidth, s = !this._data.loading, c = this._resolved?.autoScaleSplit ?? !0;
		if (n && n.seriesRef === this._data.series && n.sourceKey === t && n.hiddenKey === e && n.startTime === i && n.endTime === a && n.extendStairToEnd === s && n.autoScaleSplit === c && n.containerWidth === o) return n.data;
		let l = this._maxXTicks(), u = this._buildRenderSeries(), d = u.filter((e) => !this._hiddenSeriesIds.includes(e.id)), f = {
			start: i,
			end: Math.max(a, i + 1)
		}, p = this._data.debugPerformance, m = p ? M() : 0, h = Xr(u, d, f, this._resolved?.disableClimateOverlay ?? !1, l, s, c), g = p ? M() - m : 0;
		return p && N(p, "chart.build_data", {
			allSeriesCount: u.length,
			visibleSeriesCount: d.length,
			pointCount: d.reduce((e, t) => e + t.points.length, 0),
			groupCount: h.numericScales.length,
			segmentCount: h.segments.length,
			lineCount: h.numericLines.length,
			buildDurationMs: Math.round(g)
		}), this._chartRenderCache = {
			seriesRef: this._data.series,
			sourceKey: t,
			hiddenKey: e,
			startTime: i,
			endTime: a,
			extendStairToEnd: s,
			autoScaleSplit: c,
			containerWidth: o,
			data: h
		}, h;
	}
	_graphGroups(e) {
		let t = this._maxXTicks(), n = this._graphHeightFor(e), r = this._graphGroupRenderCache;
		if (r && r.dataRef === e && r.maxXTicks === t && r.graphHeight === n) return r.groups;
		let i = oi(e, t, n);
		return this._graphGroupRenderCache = {
			dataRef: e,
			maxXTicks: t,
			graphHeight: n,
			groups: i
		}, i;
	}
	_lineDomKey(e, t) {
		return `${t}:${e}`;
	}
	_safeLineDomId(e) {
		return e.replace(/[^a-zA-Z0-9]/g, "_");
	}
	_shouldAnimateLine(e, t, n = e.endX) {
		let r = this._prevClipX.get(t) ?? 0;
		return this._data.loading && !this._suppressLineAnimation && !this._suppressLiveRangeAnimation && this._data.changedSourceIds.has(e.id) && n > r;
	}
	_graphHeightFor(e) {
		if (!this._chartSurfaceConstrained || this._chartSurfaceHeight <= 0) return 180;
		let t = this._graphCountFor(e), n = this._measuredGraphLayout?.graphCount === t ? this._measuredGraphLayout.overheadHeight : void 0, r = this._estimatedGraphOverhead(e, t), i = n ?? r, a = this._chartSurfaceHeight - i, o = this._containerWidth > 0 ? this._containerWidth * 640 / 720 : 640, s = Math.max(180, Math.min(Math.floor(o * bs), Math.floor(this._chartSurfaceHeight / t * xs), Ss)), c = Math.floor(Math.max(0, a) / t);
		return Math.max(ys, Math.min(c, s));
	}
	_graphCountFor(e) {
		return Math.max(new Set(e.numericScales.map((e) => e.graphKey)).size, +!!e.allSeries.some((e) => e.valueType !== "number" && e.valueType !== "boolean"), 1);
	}
	_estimatedGraphOverhead(e, t) {
		let n = e.allSeries.filter((e) => e.valueType !== "number" && e.valueType !== "boolean").length, r = this._resolved?.showLegend ?? !0 ? t * 30 : 0;
		return t * 62 + r + (n > 0 ? 10 + n * 14 : 0);
	}
	_graphAxisGutters(e) {
		if (!(this._resolved?.showScale ?? !0)) return {
			left: "0px",
			right: "0px"
		};
		let t = 0, n = 0;
		for (let r of e) {
			let e = this._axisSeriesDots(r, "left"), i = this._axisSeriesDots(r, "right"), a = e.length || +!!this._draggingAxisSeriesId, o = i.length || +!!this._draggingAxisSeriesId;
			t = Math.max(t, Ms(r.yLabels, a)), n = Math.max(n, Ms(r.rightYLabels, o));
		}
		return {
			left: `${t}px`,
			right: `${n}px`
		};
	}
	_renderGraphGroup(e, t, n) {
		let r = this._resolved?.showLegend ?? !0, i = this._resolved?.showGrid ?? !0, a = this._resolved?.showScale ?? !0, o = e.series.map((e) => e.id).join("|"), s = a ? this._axisSeriesDots(e, "left") : [], c = a ? this._axisSeriesDots(e, "right") : [], l = 28 + e.graphHeight, u = l + 3, d = l + 16 + 6;
		return E`
      <div class="graph-section">
        <div class="graph-row" style=${`--axis-label-gap:${Os}px;--axis-left-gutter:${n.left};--axis-right-gutter:${n.right};`}>
          <div
            class="axis-labels axis-labels--left"
            style="height:${e.canvasHeight}px"
            @dragover=${(e) => this._onAxisDragOver("left", e)}
            @dragleave=${(e) => this._onAxisDragLeave("left", e)}
            @drop=${(t) => this._onAxisDrop(e, "left", t)}
          >
            ${a ? this._renderAxisColorDots(e, s, "left") : O}
            ${a ? e.yLabels.map((e) => E`<span class="y-axis-label y-axis-label--left" style="top:${e.y.toFixed(1)}px;">${e.value}</span>`) : O}
          </div>
          <div
            class="graph-canvas"
            data-series-ids=${o}
            style="height:${e.canvasHeight}px"
            @wheel=${(e) => this._onGraphWheel(e)}
            @pointerdown=${(e) => this._onGraphPointerDown(e)}
            @pointermove=${(e) => this._onGraphPointerMove(e)}
            @pointerup=${(e) => this._onGraphPointerEnd(e)}
            @pointercancel=${(e) => this._onGraphPointerEnd(e)}
          >
            <svg
              viewBox="${40} 0 ${640} ${e.svgHeight}"
              height="${e.svgHeight}"
              preserveAspectRatio="none"
            >
              ${i ? e.xLabels.map((e) => D`
                      <line class="grid-line grid-line--vertical" x1=${e.x.toFixed(1)} y1=${18} x2=${e.x.toFixed(1)} y2=${l}></line>
                    `) : O}
              ${i ? e.yLabels.map((e) => D`
                      <line class="grid-line grid-line--horizontal" x1=${40} y1=${e.y.toFixed(1)} x2=${680} y2=${e.y.toFixed(1)}></line>
                    `) : O}
              <defs>
                ${e.lines.map((n) => {
			let r = this._lineDomKey(n.id, t), i = this._safeLineDomId(r), a = `clip-${i}`, o = `rect-${i}`, s = n.endX;
			return D`
                    <clipPath id=${a}>
                      <rect id=${o} x="0" y="0" width=${this._shouldAnimateLine(n, r, s) ? this._prevClipX.get(r) ?? 0 : s} height=${e.svgHeight}></rect>
                    </clipPath>
                  `;
		})}
              </defs>
              ${e.heatingAreas.map((e) => D`<polygon class="climate-heating-area" points=${e.points}></polygon>`)}
              ${e.columns.map((e) => D`<rect class="column" x=${e.x.toFixed(1)} y=${e.y.toFixed(1)} width=${e.width.toFixed(1)} height=${e.height.toFixed(1)} fill=${e.fill}></rect>`)}
              ${e.lines.map((e) => {
			let n = this._lineDomKey(e.id, t), r = `clip-${this._safeLineDomId(n)}`, i = e.endX, a = this._shouldAnimateLine(e, n, i);
			return D`<path class="line" style=${`--better-history-line-width:${e.lineWidth};`} clip-path="url(#${r})" data-line-id=${e.id} data-line-dom-key=${n} data-animate-clip=${a ? "true" : O} data-target-x=${i} d=${e.path} stroke=${e.color}></path>`;
		})}
              ${e.pointMarkers.map((e) => {
			let n = this._lineDomKey(e.id, t), r = `clip-${this._safeLineDomId(n)}`;
			return D`
                  <path
                    class="point-markers"
                    style=${`--better-history-point-diameter:${e.radius * 2};`}
                    clip-path="url(#${r})"
                    d=${e.path}
                    stroke=${e.color}
                  ></path>
                `;
		})}
              ${e.segments.map((e) => D`<rect class="segment" x=${e.x} y=${e.y} width=${e.width} height="9" fill=${e.fill}></rect>`)}
              ${e.series.filter((e) => e.valueType !== "number" && e.valueType !== "boolean").map((e, t) => D`<rect class="segment-border" x=${40} y=${d + t * 14} width=${640} height="9" fill="none" stroke=${e.color}></rect>`)}
              ${a ? D`<line class="axis" x1=${40} y1=${18} x2=${40} y2=${l}></line>` : O}
              ${a && e.rightYLabels.length > 0 ? D`<line class="axis" x1=${680} y1=${18} x2=${680} y2=${l}></line>` : O}
              ${a ? D`<line class="axis" x1=${40} y1=${l} x2=${680} y2=${l}></line>` : O}
              ${a && e.scale ? e.yLabels.map((e) => D`
                      <line class="axis tick" x1=${40} y1=${e.y.toFixed(1)} x2=${44} y2=${e.y.toFixed(1)}></line>
                    `) : O}
              ${a ? e.rightYLabels.map((e) => D`
                      <line class="axis tick" x1=${676} y1=${e.y.toFixed(1)} x2=${680} y2=${e.y.toFixed(1)}></line>
                    `) : O}
            </svg>
            ${a ? e.xLabels.map((e) => {
			let t = ((e.x - 40) / 640 * 100).toFixed(2);
			return E`<span class="x-axis-label ${e.bold ? "x-axis-label--bold" : ""}" style="left:${t}%;top:${u}px;">${e.label}</span>`;
		}) : O}
          </div>
          <div
            class="axis-labels axis-labels--right"
            style="height:${e.canvasHeight}px"
            @dragover=${(e) => this._onAxisDragOver("right", e)}
            @dragleave=${(e) => this._onAxisDragLeave("right", e)}
            @drop=${(t) => this._onAxisDrop(e, "right", t)}
          >
            ${a ? this._renderAxisColorDots(e, c, "right") : O}
            ${a ? e.rightYLabels.map((e) => E`<span class="y-axis-label y-axis-label--right" style="top:${e.y.toFixed(1)}px;">${e.value}</span>`) : O}
          </div>
        </div>
        ${r && e.allSeries.length > 0 ? E`
            <div class="graph-legend">
              ${e.allSeries.map((e) => E`
                  <button class="legend-item" ?hidden-series=${this._hiddenSeriesIds.includes(e.id)} @click=${() => this._toggleSeries(e.id)}>
                    <span class="swatch" style=${e.valueType === "string" ? `background:color-mix(in srgb,${e.color} 30%,transparent);border:1px solid ${e.color};` : `background:${e.color};`}></span>
                    <span class="legend-label">${e.label}</span>
                  </button>
                `)}
            </div>
          ` : O}
      </div>
    `;
	}
	_axisSeriesDots(e, t) {
		let n = new Set(e.scales.filter((e) => e.axis === t).flatMap((e) => [...e.ids]));
		return e.series.filter((e) => (e.valueType === "number" || e.valueType === "boolean") && n.has(e.id));
	}
	_renderAxisColorDots(e, t, n) {
		let r = this._draggingAxisSeriesId;
		if (t.length === 0 && !r) return O;
		let i = this._axisDropTarget === n && r ? this._canDropAxisSeries(e, r, n) ? "valid" : "invalid" : void 0, a = i === "valid" && r ? e.series.find((e) => e.id === r)?.color : void 0;
		return E`
      <span
        class="axis-color-dots axis-color-dots--${n}"
        style="top:${1}px;"
        data-drop-state=${i ?? O}
        @dragover=${(e) => this._onAxisDragOver(n, e)}
        @dragleave=${() => this._onAxisDragLeave(n)}
        @drop=${(t) => this._onAxisDrop(e, n, t)}
        @touchstart=${(t) => this._onAxisDotsTouchStart(e, n, t)}
      >
        ${a && n === "left" ? E`<span class="axis-drop-preview"><span class="axis-color-dot" style="background:${a};"></span></span>` : O}
        ${t.map((t) => {
			let r = this._canDragAxisSeries(e, t.id, n);
			return E`
            <span
              class="axis-color-dot-hit axis-color-dot-hit--${n}"
              style="color:${t.color};"
              data-series-id=${t.id}
              draggable=${r}
              ?dragging=${this._draggingAxisSeriesId === t.id}
              title=${t.label}
              @dragstart=${(r) => this._onAxisDotDragStart(e, t.id, n, r)}
              @dragend=${() => this._onAxisDotDragEnd()}
              @contextmenu=${(e) => e.preventDefault()}
            >
              <span class="axis-color-dot" style="background:${t.color};"></span>
            </span>
          `;
		})}
        ${a && n === "right" ? E`<span class="axis-drop-preview"><span class="axis-color-dot" style="background:${a};"></span></span>` : O}
      </span>
    `;
	}
	_axisDraggableSeries(e) {
		let t = e.series.filter((e) => e.valueType === "number" || e.valueType === "boolean"), n = new Set(t.map((e) => Ns(e.unit)));
		return t.length >= 2 && n.size === 1 ? t : [];
	}
	_canDragAxisSeries(e, t, n) {
		return this._canDropAxisSeries(e, t, n === "left" ? "right" : "left");
	}
	_canDropAxisSeries(e, t, n) {
		let r = this._axisDraggableSeries(e).find((e) => e.id === t);
		if (!r) return !1;
		let i = e.scales.find((e) => e.axis === n);
		return i ? e.series.filter((e) => i.ids.has(e.id)).every((e) => Ns(e.unit) === Ns(r.unit)) : n === "right";
	}
	_onAxisDotDragStart(e, t, n, r) {
		this._canDragAxisSeries(e, t, n) ? (this._draggingAxisSeriesId = t, r.dataTransfer?.setData("text/plain", t), r.dataTransfer && (r.dataTransfer.effectAllowed = "move")) : r.preventDefault();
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
		let n = t?.currentTarget, r = t?.relatedTarget;
		n instanceof Node && r instanceof Node && n.contains(r) || this._axisDropTarget === e && (this._axisDropTarget = void 0);
	}
	_onAxisDrop(e, t, n) {
		let r = this._draggingAxisSeriesId ?? n?.dataTransfer?.getData("text/plain");
		r && (n?.preventDefault(), this._axisDropTarget = void 0, this._canDropAxisSeries(e, r, t) && (this._scalePreferences = {
			...this._scalePreferences,
			[r]: t === "right" ? "secondary" : "primary"
		}));
	}
	_onAxisDotsTouchStart(e, t, n) {
		let r = n.touches?.[0], i = n.currentTarget;
		if (!r || !i) return;
		let a = this._nearestAxisDot(i, r.clientX, r.clientY);
		a && this._onAxisDotTouchStart(e, a, t, n);
	}
	_nearestAxisDot(e, t, n) {
		let r;
		return e.querySelectorAll(".axis-color-dot-hit[data-series-id]").forEach((e) => {
			let i = e.dataset.seriesId;
			if (!i) return;
			let a = e.getBoundingClientRect(), o = a.left + a.width / 2, s = a.top + a.height / 2, c = Math.hypot(t - o, n - s);
			(!r || c < r.distance) && (r = {
				id: i,
				distance: c
			});
		}), r?.id;
	}
	_onAxisDotTouchStart(e, t, n, r) {
		if (!this._canDragAxisSeries(e, t, n)) return;
		r.preventDefault();
		let i = e.series.find((e) => e.id === t);
		if (!i) return;
		let a = r.currentTarget?.closest(".graph-row");
		this._draggingAxisSeriesId = t;
		let o = this.renderRoot?.querySelector(".axis-touch-drag-preview");
		if (o) {
			o.style.display = "block", o.style.background = i.color;
			let e = r.touches?.[0];
			e && this._positionAxisTouchPreview(o, e);
		}
		let s = (e) => {
			e.preventDefault();
			let t = e.touches[0];
			t && (this._axisDropTarget = a ? this._touchDropTarget(a, t.clientX, t.clientY) : void 0, o && this._positionAxisTouchPreview(o, t));
		}, c = () => {
			document.removeEventListener("touchmove", s), document.removeEventListener("touchend", c), document.removeEventListener("touchcancel", c), o && (o.style.display = "none", o.style.background = "");
			let t = this._axisDropTarget;
			t && this._onAxisDrop(e, t), this._clearAxisDrag();
		};
		document.addEventListener("touchmove", s, { passive: !1 }), document.addEventListener("touchend", c), document.addEventListener("touchcancel", c);
	}
	_positionAxisTouchPreview(e, t) {
		e.style.left = `${t.clientX}px`, e.style.top = `${t.clientY - ws}px`;
	}
	_touchDropTarget(e, t, n) {
		let r = e.querySelector(".axis-labels--left"), i = e.querySelector(".axis-labels--right");
		if (r && this._isTouchInsideAxisDropZone(r, t, n)) return "left";
		if (i && this._isTouchInsideAxisDropZone(i, t, n)) return "right";
	}
	_isTouchInsideAxisDropZone(e, t, n) {
		let r = e.getBoundingClientRect();
		return t >= r.left - Ts && t <= r.right + Ts && n >= r.top && n <= r.bottom;
	}
	_animateClipPaths() {
		let e = this.renderRoot;
		e && e.querySelectorAll("path[data-line-id]").forEach((t) => {
			let n = t.getAttribute("data-line-id"), r = t.getAttribute("data-line-dom-key") ?? n, i = Number(t.getAttribute("data-target-x"));
			if (!n || !r || !Number.isFinite(i)) return;
			let a = this._prevClipX.get(r) ?? 0, o = this._safeLineDomId(r), s = e.querySelector(`#rect-${o}`);
			if (s instanceof SVGRectElement) {
				if (t.getAttribute("data-animate-clip") !== "true") {
					s.style.removeProperty("transition"), s.setAttribute("width", i.toString()), this._prevClipX.set(r, i);
					return;
				}
				s.style.setProperty("transition", "none"), s.setAttribute("width", a.toString()), s.getBoundingClientRect(), s.style.setProperty("transition", "width 0.9s cubic-bezier(0.25, 0.1, 0.25, 1)"), s.setAttribute("width", i.toString()), this._prevClipX.set(r, i);
			}
			t.removeAttribute("data-animate-clip");
		});
	}
	_renderChartBody() {
		if (this._data.error) {
			this._queueGraphVisible(!1);
			let e = /timed?\s*out/i.test(this._data.error);
			return E`<div class="error">${z(this.hass, e ? "error_timeout" : "error")}</div>`;
		}
		if (!this._resolved || this._resolved.series.length === 0 && this._selectedSourcesForDisplay().length === 0) return this._queueGraphVisible(!1), O;
		let e = this._chartData(), t = e.visibleSeries.some((e) => e.points.length > 0), n = this._resolved.showTooltip, r = this._graphGroups(e), i = this._graphAxisGutters(r), a = r.length > 0 && (t || this._data.loading), o = this._isViewRangeZoomed();
		this._queueGraphVisible(a), this._suppressLineAnimation = this._wasLoading && !this._data.loading;
		let s = r.reduce((e, t) => e + t.canvasHeight, 0);
		if (t && n) {
			let t = r.flatMap((e) => e.allSeries.map((e) => ({
				id: e.id,
				label: e.label,
				color: e.color,
				decimals: li(this.hass, e.entity, e.id.startsWith("attr:"), e.decimals),
				unit: e.unit
			})));
			this._tooltip.sync(t, this._data.series, this._hiddenSeriesIds, s, e.timeBounds, di(this.hass, this.language));
		}
		return E`
      <div class="chart-surface">
        ${a ? E`
              <div class="chart-graphs"
                ?zoomed=${o}
                @pointermove=${n ? (e) => this._tooltip.handlePointerMove(e) : O}
                @pointerleave=${n ? () => this._tooltip.handlePointerLeave() : O}
              >
                ${r.map((e, t) => this._renderGraphGroup(e, t, i))}
                ${n ? this._tooltip.renderTooltip() : O}
              </div>` : this._data.loading ? O : E`<div class="empty">${z(this.hass, "empty")}</div>`}
      </div>
    `;
	}
	_renderEntityPickerUI() {
		if (!this._resolved?.showEntityPicker || !this._entityComponentsReady || !this._targetPickerLoadComplete) return O;
		let e = this._entityActionsEntityId ? this._targetSources().find((e) => e.entityId === this._entityActionsEntityId) : void 0;
		return to({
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
			explicitTargetEntityIds: V(this._selectedTargets),
			draggingSourceId: this._draggingSourceId,
			resolved: this._activeResolvedConfig(),
			loading: this._data.loading,
			attributeSearch: this._attributeSearch,
			getItems: this._getEntityPickerItems,
			getAdditionalItems: this._getAdditionalEntityPickerItems,
			onEntityPickerOpened: () => this._onEntityPickerOpened(),
			onEntityPickerClosed: () => this._onEntityPickerClosed(),
			onEntitySelected: (e) => this._onEntitySelected(e),
			onTargetSelectionChanged: (e) => this._onTargetSelectionChanged(e),
			onEntityActionsOpen: (e, t, n) => this._openEntityActions(e, t, n),
			onEntityStateAdded: (e) => this._setExplicitTargetEntity(e, !0, !1),
			onEntityStateRemoved: (e) => this._setExplicitTargetEntity(e, !1, !1),
			onAttributeSearchChanged: (e) => {
				this._attributeSearch = e;
			},
			onSourceAdded: (e) => this._addSource(e),
			onSourceRemoved: (e) => this._removeSource(e),
			onSourceDragStart: (e, t) => this._onSourceDragStart(e, t),
			onSourceDragOver: (e, t) => this._onSourceDragOver(e, t),
			onSourceDragEnd: () => this._onSourceDragEnd(),
			onSourceDrop: (e, t) => this._onSourceDrop(e, t),
			sourceSettingsSourceId: this._sourceSettingsSourceId,
			sourceSettingsUnit: this._sourceSettingsSource()?.unit,
			sourceSettingsGroup: this._sourceSettingsSource() ? Fs(this._sourceSettingsSource()) : void 0,
			sourceSettingsNumeric: this._sourceSettingsSource()?.valueType === "number",
			sourceSettingsDecimals: this._sourceSettingsSource()?.decimals,
			entityActionsEntityId: this._entityActionsEntityId,
			onEntityActionsClose: () => this._closeEntityActions(),
			onEntityAttributesSelect: () => this._selectAttributesFromEntityActions(),
			entityActionsDecimals: this._entityActionsEntityId ? this._targetSettings[this._entityActionsEntityId]?.decimals : void 0,
			entityActionsUnit: e?.unit,
			entityActionsGroup: e ? Fs(e) : void 0,
			...this._activeResolvedSeries().some((e) => e.id === `state:${this._entityActionsEntityId}`) ? {} : {
				onEntityDecimalsChanged: (e, t) => this._updateTargetSettings(e, { decimals: ci(t) }),
				onEntityUnitChanged: (e, t) => this._updateTargetSettings(e, { unit: t.trim() || void 0 }),
				onEntityGroupChanged: (e, t) => this._updateTargetSettings(e, { group: t.trim() || void 0 })
			},
			onSourceSettingsOpen: (e) => this._openSourceSettings(e),
			onSourceSettingsClose: () => {
				this._sourceSettingsSourceId = void 0;
			},
			onSourceSettingsDecimalsChanged: (e) => this._updateSourceSettings({ decimals: ci(e) }),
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
			onCloseMenu: () => this._closeAttributeMenu()
		});
	}
	_rangePercent(e, t) {
		let n = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), r = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime(), i = Math.max(r - n, 1), a = e?.getTime() ?? t.getTime();
		return Math.round((a - n) / i * 1e3);
	}
	_loadedRangeMs() {
		let e = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), t = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime(), n = Math.max(t, e + 1);
		return {
			start: e,
			end: n,
			span: n - e
		};
	}
	_isViewRangeZoomed() {
		let e = this._loadedRangeMs(), t = this._effectiveViewRange();
		return t.end.getTime() - t.start.getTime() < e.span - 1;
	}
	_zoomGraphViewAt(e, t, n, r, i, a = .25, o = 4) {
		let s = this._effectiveViewRange(), c = r ?? s.start.getTime(), l = i ?? s.end.getTime(), u = Math.max(1, l - c), d = Math.max(1, u * Math.min(o, Math.max(a, t))), f = Math.max(0, Math.min(1, e)), p = c + f * u - f * d;
		this._setViewRangeMs(p, p + d, n);
	}
	_panGraphView(e, t, n, r) {
		if (t <= 0) return;
		let i = Math.max(1, r - n), a = n - e / t * i;
		this._setViewRangeMs(a, a + i, t);
	}
	_wheelDeltaPx(e) {
		return e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
	}
	_isTrackpadPinchWheel(e) {
		return e.deltaMode === 0 && Math.abs(e.deltaY) < ls;
	}
	_onGraphWheel(e) {
		if (!(e.ctrlKey || e.metaKey)) return;
		let t = e.currentTarget;
		if (!(t instanceof HTMLElement)) return;
		let n = t.getBoundingClientRect();
		if (n.width <= 0) return;
		e.preventDefault(), e.stopPropagation();
		let r = (e.clientX - n.left) / n.width, i = this._isTrackpadPinchWheel(e), a = i ? cs : ss, o = Math.exp(this._wheelDeltaPx(e) * a);
		this._zoomGraphViewAt(r, o, n.width, void 0, void 0, i ? us : void 0, i ? ds : void 0);
	}
	_onGraphPointerDown(e) {
		let t = e.currentTarget;
		if (t instanceof HTMLElement) {
			if (e.pointerType === "mouse") {
				if (e.button !== 0 || !this._isViewRangeZoomed()) return;
				let n = t.getBoundingClientRect();
				if (n.width <= 0) return;
				let r = this._effectiveViewRange();
				this._graphMouseDrag = {
					pointerId: e.pointerId,
					startX: e.clientX,
					startY: e.clientY,
					startViewStart: r.start.getTime(),
					startViewEnd: r.end.getTime(),
					width: n.width,
					active: !1,
					target: t
				}, t.setPointerCapture(e.pointerId);
			} else if (e.pointerType === "touch" && (this._graphTouchPointers.set(e.pointerId, {
				x: e.clientX,
				y: e.clientY
			}), this._graphTouchPointers.size === 2)) {
				for (let e of this._graphTouchPointers.keys()) t.setPointerCapture(e);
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
		let n = e.clientX - t.startX, r = e.clientY - t.startY;
		if (!t.active) {
			if (Math.max(Math.abs(n), Math.abs(r)) < fs) return;
			if (Math.abs(r) > Math.abs(n)) {
				this._endGraphMouseDrag(e.pointerId);
				return;
			}
			t.active = !0, t.target.toggleAttribute("graph-dragging", !0), this._tooltip.handlePointerLeave();
		}
		e.preventDefault(), e.stopPropagation(), this._panGraphView(n, t.width, t.startViewStart, t.startViewEnd);
	}
	_endGraphMouseDrag(e) {
		let t = this._graphMouseDrag;
		t && (t.target.toggleAttribute("graph-dragging", !1), t.target.hasPointerCapture(e) && t.target.releasePointerCapture(e), this._graphMouseDrag = void 0);
	}
	_startGraphTouchGesture(e) {
		let t = this._graphTouchPair();
		if (!t) return;
		let n = e.getBoundingClientRect();
		if (n.width <= 0) return;
		let [r, i] = t, a = (r.x + i.x) / 2, o = (r.y + i.y) / 2, s = this._effectiveViewRange();
		this._graphTouchGesture = {
			mode: "pending",
			startCenterX: a,
			startCenterY: o,
			startDistanceX: Math.abs(r.x - i.x),
			startDistanceY: Math.abs(r.y - i.y),
			startViewStart: s.start.getTime(),
			startViewEnd: s.end.getTime(),
			width: n.width,
			anchorPercent: (a - n.left) / n.width,
			target: e
		};
	}
	_moveGraphTouchGesture(e) {
		let t = this._graphTouchGesture, n = this._graphTouchPair();
		if (!t || !n) return;
		let [r, i] = n, a = (r.x + i.x) / 2, o = (r.y + i.y) / 2, s = Math.abs(r.x - i.x), c = Math.abs(r.y - i.y), l = Math.abs(s - t.startDistanceX), u = Math.abs(a - t.startCenterX), d = Math.max(Math.abs(o - t.startCenterY), Math.abs(c - t.startDistanceY));
		if (t.mode === "pending") {
			let e = Math.max(l, u), n = Math.max(e, d), r = Math.max(s, t.startDistanceX) >= ms;
			if (n < ps) return;
			if (d > e * vs) {
				t.mode = "scroll";
				return;
			}
			if (r && l >= ps && l >= u * 1.35) t.mode = "pinch";
			else {
				t.mode = "scroll";
				return;
			}
			this._tooltip.handlePointerLeave();
		}
		if (t.mode !== "scroll" && (e.preventDefault(), e.stopPropagation(), t.mode === "pinch")) {
			let e = (Math.max(1, s) - t.startDistanceX) / t.width;
			this._zoomGraphViewAt(t.anchorPercent, Math.exp(-e * hs), t.width, t.startViewStart, t.startViewEnd, gs, _s);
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
		return window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? es : $o;
	}
	_rangeThumbHalfWidthPx() {
		return (window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? os : as) / 2;
	}
	_rangeThumbHitWidthPx() {
		return window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ? is : rs;
	}
	_minViewSpanMs(e = this._rangeSliderTrackWidthPx()) {
		let { span: t } = this._loadedRangeMs(), n = this._minViewRangeGapPx(), r = Math.max(e ?? ts, n), i = Math.ceil(t * n / r), a = Math.min(6e4, Math.max(1, Math.floor(t / 1e3)));
		return Math.min(t, Math.max(1, i, a));
	}
	_minViewRangeStep(e) {
		let t = this._loadedRangeMs();
		return Math.max(1, Math.ceil(this._minViewSpanMs(e) / t.span * ns));
	}
	_percentFromRangePointer(e, t) {
		return Math.round(Math.max(0, Math.min(t.width, e.clientX - t.left)) / t.width * ns);
	}
	_setViewRangeMs(e, t, n) {
		let r = this._loadedRangeMs(), i = this._minViewSpanMs(n), a = Math.max(t - e, i), o = Math.min(a, r.span), s = Math.min(Math.max(e, r.start), r.end - o), c = s + o;
		this._viewStart = new Date(s), this._viewEnd = new Date(c), this.dispatchEvent(new CustomEvent("view-range-changed", {
			detail: {
				start: this._viewStart,
				end: this._viewEnd
			},
			bubbles: !0,
			composed: !0
		}));
	}
	_dateFromRangePercent(e) {
		let t = this._resolved?.startDate.getTime() ?? this._effectiveStartDate().getTime(), n = this._rangeExtendsFuture() ? this._effectiveEndDate().getTime() : this._resolved?.endDate.getTime() ?? this._effectiveEndDate().getTime();
		return new Date(t + Math.max(0, Math.min(ns, e)) / ns * (n - t));
	}
	_formatRangeDate(e) {
		return e.toLocaleString(this._resolved?.language ?? void 0, {
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit"
		});
	}
	_setViewRangePartPercent(e, t, n, r) {
		let i = this._effectiveViewRange(), a = this._rangePercent(i.start, i.start), o = this._rangePercent(i.end, i.end), s = this._minViewRangeStep(n), c;
		e === "start" ? (c = Math.min(Math.max(t, 0), o - s), r && (r.value = String(c)), this._setViewRangeMs(this._dateFromRangePercent(c).getTime(), i.end.getTime(), n)) : (c = Math.max(Math.min(t, ns), a + s), r && (r.value = String(c)), this._setViewRangeMs(i.start.getTime(), this._dateFromRangePercent(c).getTime(), n));
	}
	_setViewRangePart(e, t) {
		let n = t.currentTarget;
		this._setViewRangePartPercent(e, Number(n.value), this._rangeSliderTrackWidthPx(n), n);
	}
	_startRangeSelectionDrag(e, t, n) {
		let r = t.getBoundingClientRect();
		if (r.width <= 0) return;
		let i = this._loadedRangeMs(), a = this._effectiveViewRange(), o = a.start.getTime(), s = a.end.getTime() - o;
		if (s >= i.span - 1) return;
		e.preventDefault(), e.stopPropagation();
		let c = e.clientX;
		t.setPointerCapture(e.pointerId), n.toggleAttribute("dragging", !0);
		let l = (e) => {
			e.preventDefault();
			let t = (e.clientX - c) / r.width * i.span, n = Math.min(Math.max(o + t, i.start), i.end - s);
			this._setViewRangeMs(n, n + s);
		}, u = () => {
			n.toggleAttribute("dragging", !1), t.removeEventListener("pointermove", l), t.removeEventListener("pointerup", u), t.removeEventListener("pointercancel", u);
		};
		t.addEventListener("pointermove", l), t.addEventListener("pointerup", u), t.addEventListener("pointercancel", u);
	}
	_startRangeThumbDrag(e, t, n, r) {
		e.preventDefault(), e.stopPropagation();
		let i = this._rangeSliderTrackWidthPx(t), a = (e) => {
			let r = t.getBoundingClientRect();
			r.width > 0 && this._setViewRangePartPercent(n, this._percentFromRangePointer(e, r), r.width);
		}, o = (e) => {
			e.preventDefault(), a(e);
		}, s = () => {
			t.removeEventListener("pointermove", o), t.removeEventListener("pointerup", s), t.removeEventListener("pointercancel", s);
		};
		t.setPointerCapture(e.pointerId), this._setViewRangePartPercent(n, r, i), t.addEventListener("pointermove", o), t.addEventListener("pointerup", s), t.addEventListener("pointercancel", s);
	}
	_onRangeSliderStackPointerDown(e) {
		if (e.button !== 0) return;
		let t = e.currentTarget, n = t.querySelector(".range-selection-hit");
		if (!(n instanceof HTMLElement)) return;
		let r = t.getBoundingClientRect();
		if (r.width <= 0) return;
		let i = this._effectiveViewRange(), a = this._rangePercent(i.start, i.start), o = this._rangePercent(i.end, i.end), s = a / ns * r.width, c = o / ns * r.width, l = Math.max(0, Math.min(r.width, e.clientX - r.left)), u = this._percentFromRangePointer(e, r), d = this._rangeThumbHalfWidthPx(), f = this._rangeThumbHitWidthPx(), p = s <= f, m = c >= r.width - f, h = Math.max(0, s - f), g = Math.min(r.width, s + (p ? f : d)), _ = Math.max(0, c - (m ? f : d)), v = Math.min(r.width, c + f);
		if (l > g && l < _ || g >= _ && l >= s && l <= c) {
			this._startRangeSelectionDrag(e, t, n);
			return;
		}
		let y = l >= h && l <= g ? "start" : l >= _ && l <= v ? "end" : Math.abs(l - s) <= Math.abs(l - c) ? "start" : "end";
		this._startRangeThumbDrag(e, t, y, u);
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
		let e = this._effectiveViewRange(), t = this._buildRenderSeries().filter((e) => !this._hiddenSeriesIds.includes(e.id)).map((t) => ({
			id: t.id,
			entityId: t.id.startsWith("attr:") ? t.id.slice(5).split(":")[0] : t.id.replace(/^state:/, ""),
			attribute: t.id.startsWith("attr:") ? t.id.slice(5).split(":").slice(1).join(":") : void 0,
			label: t.label,
			unit: t.unit,
			decimals: li(this.hass, t.entity, t.id.startsWith("attr:"), t.decimals),
			valueType: t.valueType,
			lineMode: t.lineMode,
			showPoints: t.showPoints,
			pointRadius: t.pointRadius,
			scalePreference: t.scalePreference,
			color: t.color,
			points: t.points.filter((t) => t.time >= e.start.getTime() && t.time <= e.end.getTime()).map((e) => ({
				timestamp: new Date(e.time).toISOString(),
				value: e.value
			}))
		})), n = {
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
		}, r = new Blob([JSON.stringify(n, null, 2)], { type: "application/json" }), i = URL.createObjectURL(r), a = document.createElement("a"), o = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
		a.href = i, a.download = `ha-better-history-${o}.json`, a.click(), URL.revokeObjectURL(i);
	}
	_importData() {
		let e = document.createElement("input");
		e.type = "file", e.accept = "application/json,.json", e.addEventListener("change", () => {
			let t = e.files?.[0];
			t && t.text().then((e) => this._applyImportedData(JSON.parse(e))).catch(() => this._data.setError("Invalid import file"));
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
		let n = this._parseDate(e.viewRange?.start), r = this._parseDate(e.viewRange?.end), i = this._parseDate(e.loadedRange?.start) ?? n, a = this._parseDate(e.loadedRange?.end) ?? r;
		if (!n || !r || !i || !a || i.getTime() >= a.getTime()) {
			this._data.setError("Invalid import range");
			return;
		}
		this._importedSeriesMeta = t.meta, this._importedDataActive = !0, this._importedSources = t.series.map((e) => e.source), this._targetSettings = {}, this._selectedSources = [], this._selectedTargets = {}, this._removedConfigSourceIds = [], this._rangeStart = i, this._rangeEnd = a, this._viewStart = n, this._viewEnd = r, this._hiddenSeriesIds = [], this._prevClipX.clear(), this._chartRenderCache = void 0, this._graphGroupRenderCache = void 0;
		let o = yt(this._importedSources);
		this._lastFetchKey = `${o}|${i.getTime()}|${a.getTime()}`, this._lastFetchSources = [...this._importedSources], this._data.setImportedSeries(t.series, i, a), this.dispatchEvent(new CustomEvent("data-imported", {
			detail: {
				start: i,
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
		let t = [], n = /* @__PURE__ */ new Map();
		for (let r of e) {
			if (typeof r != "object" || !r) return;
			let e = r, i = typeof e.id == "string" && e.id.trim() !== "" ? e.id : void 0, a = typeof e.entityId == "string" && e.entityId.trim() !== "" ? e.entityId : void 0, o = typeof e.label == "string" && e.label.trim() !== "" ? e.label : i, s = e.valueType === "number" || e.valueType === "boolean" || e.valueType === "string" ? e.valueType : void 0, c = Array.isArray(e.points) ? e.points : void 0;
			if (!i || !a || !o || !s || !c) return;
			let l = typeof e.attribute == "string" && e.attribute.trim() !== "" ? e.attribute : void 0, u = {
				id: i,
				kind: l ? "entity_attribute" : "entity_state",
				entityId: a,
				label: o,
				path: l?.split("."),
				valueType: s,
				unit: typeof e.unit == "string" ? e.unit : void 0,
				decimals: si(e.decimals),
				scalePreference: e.scalePreference === "primary" || e.scalePreference === "secondary" ? e.scalePreference : "auto"
			}, d = Qt(c.map((e) => this._parseImportedPoint(e, s)).filter((e) => e !== void 0).sort((e, t) => e.time - t.time));
			t.push({
				source: u,
				points: d
			}), n.set(i, {
				color: typeof e.color == "string" && e.color.trim() !== "" ? e.color : void 0,
				lineMode: e.lineMode === "line" || e.lineMode === "column" || e.lineMode === "stair" ? e.lineMode : void 0,
				scalePreference: e.scalePreference === "primary" || e.scalePreference === "secondary" ? e.scalePreference : void 0,
				showPoints: e.showPoints === !0,
				pointRadius: Ri(e.pointRadius)
			});
		}
		return {
			series: t,
			meta: n
		};
	}
	_parseImportedPoint(e, t) {
		if (typeof e != "object" || !e) return;
		let n = e, r = Date.parse(String(n.timestamp ?? "")), i = n.value;
		if (Number.isFinite(r) && (i === null || t === "number" && typeof i == "number" && Number.isFinite(i) || t === "boolean" && typeof i == "boolean" || t === "string" && typeof i == "string")) return {
			time: r,
			value: i
		};
	}
	_parseDate(e) {
		if (typeof e != "string") return;
		let t = Date.parse(e);
		return Number.isFinite(t) ? new Date(t) : void 0;
	}
	_renderToolsPanel() {
		if (!this.toolsOpen || !this._resolved || this._lastGraphVisible === !1) return O;
		let e = this._effectiveViewRange(), t = this._rangePercent(e.start, this._resolved.startDate), n = this._rangePercent(e.end, this._resolved.endDate), r = this._defaultLineMode(), i = this._showTimeRangeSelector(), a = this._showLineModeButtons(), o = this._showExportButton(), s = this._showImportButton();
		return !i && !a && !o && !s ? O : E`
      <div class="tools-panel">
        <div class="tool-range">
          <div class="tool-range-row">
            ${i ? E`
                <div class="tool-range-control">
                  <div class="range-values">
                    <span>${this._formatRangeDate(e.start)}</span>
                    <span>${this._formatRangeDate(e.end)}</span>
                  </div>
                  <div
                    class="range-slider-stack"
                    @pointerdown=${(e) => this._onRangeSliderStackPointerDown(e)}
                  >
                    <div
                      class="range-selection"
                      style="left:${t / 10}%;right:${100 - n / 10}%;"
                    ></div>
                    <div
                      class="range-selection-hit"
                      style="left:${t / 10}%;right:${100 - n / 10}%;"
                    ></div>
                    <input class="range-slider" type="range" min="0" max="1000" .value=${String(t)} @input=${(e) => this._setViewRangePart("start", e)} />
                    <input class="range-slider" type="range" min="0" max="1000" .value=${String(n)} @input=${(e) => this._setViewRangePart("end", e)} />
                  </div>
                </div>
                <button
                  class="tool-action-button tool-reset-button"
                  title=${z(this.hass, "reset_zoom")}
                  aria-label=${z(this.hass, "reset_zoom")}
                  @click=${() => this._resetViewRange()}
                >
                  <ha-icon .icon=${"mdi:restore"}></ha-icon>
                </button>
              ` : O}
            <div class="tool-actions">
              ${a ? E`
                <div class="mode-switch" role="group" aria-label=${z(this.hass, "line_mode")}>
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
		].map(([e, t, n]) => E`
                    <button
                      class="mode-button"
                      ?active=${r === e}
                      title=${z(this.hass, n)}
                      @click=${() => this._setRuntimeLineMode(e)}
                    >
                      <ha-icon .icon=${t}></ha-icon>
                    </button>
                  `)}
                </div>
              ` : O}
              ${o ? E`
                  <button
                    class="tool-action-button"
                    title=${z(this.hass, "export_data")}
                    aria-label=${z(this.hass, "export_data")}
                    @click=${() => this._exportData()}
                  >
                    <ha-icon .icon=${"mdi:download"}></ha-icon>
                  </button>
                ` : O}
              ${s ? E`
                  <button
                    class="tool-action-button"
                    title=${z(this.hass, "import_data")}
                    aria-label=${z(this.hass, "import_data")}
                    ?disabled=${this._hasForcedConfigSeries()}
                    @click=${() => this._importData()}
                  >
                    <ha-icon .icon=${"mdi:upload"}></ha-icon>
                  </button>
                ` : O}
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
		let e = this._resolved?.width ?? "100%", t = this._resolved?.backgroundColor ?? "transparent", n = this._resolved?.title?.trim(), r = [
			this._resolved?.titleFontFamily ? `font-family:${this._resolved.titleFontFamily};` : "",
			this._resolved?.titleFontSize ? `font-size:${this._resolved.titleFontSize};` : "",
			this._resolved?.titleColor ? `color:${this._resolved.titleColor};` : ""
		].join(""), i = this._hasVisibleControls(), a = i || this.toolsOpen && this._lastGraphVisible !== !1;
		return E`
      <div class="root" style="width:${e};background:${t};">
        ${n ? E`<div class="graph-title" style=${r}>${n}</div>` : O}
        <div class="chart-layout">
          ${a ? E`<div class="surface-header">
                ${i ? E`<div class="controls-bar">
                      ${this._renderDatePicker()}
                      ${this._renderEntityPickerUI()}
                    </div>` : O}
                ${this._renderToolsPanel()}
              </div>` : O}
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
		this._hiddenSeriesIds = t ? [...this._hiddenSeriesIds, e] : this._hiddenSeriesIds.filter((t) => t !== e), this.dispatchEvent(new CustomEvent("series-toggled", {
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
		return !this._resolved?.showDatePicker || !this._datePickerReady ? O : xa({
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
		let n = t.getBoundingClientRect(), r = e.getBoundingClientRect(), i = this.getBoundingClientRect(), a = i.left + 8, o = i.right - 8, s = o - a, c = Math.min(420, s);
		t.style.width = `${c}px`;
		let l;
		window.matchMedia("(hover: hover) and (pointer: fine)").matches ? (l = r.left, l = Math.min(l, o - c), l = Math.max(l, a)) : (l = a, t.style.width = `${s}px`);
		let u = window.visualViewport, d = u?.offsetTop ?? 0, f = d + (u?.height ?? window.innerHeight) - 8 - r.bottom - 6, p = r.top - d - 8 - 6, m = f < Math.min(t.scrollHeight || t.offsetHeight || 420, 420) && p > f, h = Math.min(Math.max(m ? p : f, 120), 420), g = m ? Math.max(d + 8, r.top - 6 - h) : r.bottom + 6;
		t.style.maxHeight = `${h}px`, t.style.top = `${g - n.top}px`, t.style.left = `${l - n.left}px`, t.style.right = "";
	}
	_positionSourceSettingsPopover() {
		let e = this._sourceSettingsSourceId;
		if (!e) return;
		let t = this.renderRoot?.querySelector("[data-source-settings-popover]"), n = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((t) => t.dataset.sourceId === e);
		if (!t || !n) return;
		t.style.top = "0", t.style.left = "0", t.style.right = "";
		let r = t.getBoundingClientRect(), i = n.getBoundingClientRect(), a = this.getBoundingClientRect(), o = Math.min(280, Math.max(220, a.width - 16));
		t.style.width = `${o}px`;
		let s = a.left + 8, c = a.right - 8, l = Math.max(s, Math.min(i.left, c - o)), u = i.bottom + 6, d = i.top - t.offsetHeight - 6, f = u + t.offsetHeight <= window.innerHeight - 8 ? u : Math.max(8, d);
		t.style.left = `${l - r.left}px`, t.style.top = `${f - r.top}px`;
	}
	_openEntityActions(e, t, n) {
		if (!this.hass?.states[e] || !V(this._selectedTargets).includes(e)) return !1;
		let r = t.getBoundingClientRect();
		return this._sourceSettingsSourceId = void 0, this._entityActionsAnchorRect = {
			left: r.left,
			top: r.top,
			right: r.right,
			bottom: r.bottom,
			width: r.width,
			height: r.height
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
		let n = t.getBoundingClientRect(), r = window.visualViewport, i = r?.offsetLeft ?? 0, a = r?.offsetTop ?? 0, o = i + (r?.width ?? window.innerWidth), s = a + (r?.height ?? window.innerHeight), c = t.offsetWidth, l = t.offsetHeight, u = Math.max(i + 8, Math.min(e.left, o - 8 - c)), d = e.bottom + 6, f = e.top - 6 - l, p = d + l <= s - 8 ? d : f, m = Math.max(a + 8, Math.min(p, s - 8 - l));
		t.style.left = `${u - n.left}px`, t.style.top = `${m - n.top}px`;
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
		(!this._entityPickerOpen || this._attributeMenuOpen) && (this._entityPickerOpen = !0, this._attributeMenuOpen = !1, this._pushBrowserHistoryLayer("target-picker"), this._targetPickerReady || ma().then((e) => {
			this._targetPickerReady = e && customElements.get("ha-target-picker") !== void 0, this._targetPickerLoadComplete = !0;
		}));
	}
	_onEntityPickerClosed() {
		this._pendingAttributeEntityId ? (this._entityPickerOpen = !1, this._schedulePendingAttributeMenu()) : this._selectingEntityForAttributeMenu ? this._entityPickerOpen = !1 : this._closeBrowserHistoryLayer("target-picker", () => {
			this._entityPickerOpen = !1;
		});
	}
	_openAttributeMenu(e) {
		new Set(this._pickerEntities().map((e) => e.entity_id)).has(e) || (this._customEntityIds = [...this._customEntityIds, e]), this._selectedEntityId = e, this._path = [], this._attributeSearch = "", this._attributeMenuOpen = !0, this._browserHistoryEntry()?.layer === "target-picker" ? this._replaceBrowserHistoryLayer("attribute-picker") : this._pushBrowserHistoryLayer("attribute-picker");
	}
	_openPendingAttributeMenu() {
		let e = this._pendingAttributeEntityId;
		return e ? (this._pendingAttributeEntityId = void 0, this._entityPickerOpen = !1, this._openAttributeMenu(e), !0) : !1;
	}
	_schedulePendingAttributeMenu() {
		this._pendingAttributeEntityId && (this._pendingAttributeOpenTimer !== void 0 && clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = setTimeout(() => {
			this._pendingAttributeOpenTimer = void 0, this._openPendingAttributeMenu();
		}, As));
	}
	_onTargetSelectionChanged(e, t = !0) {
		let n = this._selectedTargets, r = B(e), i = new Set(V(n)), a = V(r), o = a.filter((e) => !i.has(e)), s = t && o.length === 1 && !ja(n, r) ? o[0] : void 0, c = s ? B({
			...r,
			entity_id: a.filter((e) => e !== s)
		}) : r, l = V(c), u = new Set(this.hass ? Na(this.hass, n) : []);
		this._selectedTargets = c, this._entityActionsEntityId && !l.includes(this._entityActionsEntityId) && this._closeEntityActions();
		let d = this.hass ? Na(this.hass, c) : [], f = new Set(d);
		this._targetSettings = Object.fromEntries(Object.entries(this._targetSettings).filter(([e]) => f.has(e))), s && (this._pendingAttributeEntityId = s, this._schedulePendingAttributeMenu());
		for (let e of l.filter((e) => !i.has(e))) {
			if (t) continue;
			let n = this.hass?.states[e] ? qt(this.hass.states[e]) : void 0;
			n && this._emitSeriesEvent("series-added", { source: n });
		}
		for (let e of V(n)) !l.includes(e) && u.has(e) && !f.has(e) && this._emitSeriesEvent("series-removed", { sourceId: `state:${e}` });
		this.dispatchEvent(new CustomEvent("target-selection-changed", {
			detail: {
				targets: c,
				entityIds: d
			},
			bubbles: !0,
			composed: !0
		}));
	}
	_setExplicitTargetEntity(e, t, n = !0) {
		let r = V(this._selectedTargets), i = t ? [.../* @__PURE__ */ new Set([...r, e])] : r.filter((t) => t !== e);
		this._onTargetSelectionChanged({
			...this._selectedTargets,
			entity_id: i
		}, n);
	}
	_emitSeriesEvent(e, t) {
		this.dispatchEvent(new CustomEvent(e, {
			detail: t,
			bubbles: !0,
			composed: !0
		}));
	}
	_isEventInsideAttributeOverlay(e) {
		let t = e.composedPath(), n = this.renderRoot?.querySelector(".entity-menu");
		if (n && this._pathContainsElement(t, n)) return !0;
		let r = this.renderRoot?.querySelector(".target-picker, .entity-trigger");
		if (r && this._pathContainsElement(t, r) || Array.from(this.renderRoot?.querySelectorAll(".target-chip") ?? []).some((e) => this._pathContainsElement(t, e))) return !0;
		let i = this.renderRoot?.querySelector("[data-source-settings-popover]");
		if (i && this._pathContainsElement(t, i)) return !0;
		let a = this.renderRoot?.querySelector("[data-entity-actions-popover]");
		if (a && this._pathContainsElement(t, a)) return !0;
		if (this._sourceSettingsSourceId) {
			let e = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((e) => e.dataset.sourceId === this._sourceSettingsSourceId);
			if (e && this._pathContainsElement(t, e)) return !0;
		}
		for (let e of t) {
			if (e === this) break;
			if (!(e instanceof HTMLElement)) continue;
			let t = e.localName;
			if (t === "ha-generic-picker" || t === "ha-target-picker" || t === "ha-combo-box" || t === "ha-picker-combo-box" || t === "wa-popover" || t === "vaadin-combo-box-overlay" || t === "mwc-menu-surface" || t === "md-menu") return !0;
		}
		return !1;
	}
	_pathContainsElement(e, t) {
		return e.some((e) => e instanceof Node && t.contains(e));
	}
	_sourceWithAttributeUnit(e) {
		if (e.kind !== "entity_attribute" || !e.path || e.unit) return e;
		if (e.entityId.startsWith("climate.") && e.path.length === 1 && Ds.has(e.path[0])) {
			let t = this._climateTemperatureUnit(e.entityId);
			if (t) return {
				...e,
				unit: t
			};
		}
		let t = Di(e.path, this.attributeUnits ?? this.config?.attributeUnits), n = Ei(t) ? this._resolvedTemperatureUnit() ?? t : t;
		return !n || e.unit === n ? e : {
			...e,
			unit: n
		};
	}
	_climateTemperatureUnit(e) {
		let t = this.hass?.states[e], n = t?.attributes.temperature_unit;
		if (typeof n == "string" && n !== "") return n;
		let r = t?.attributes.unit_of_measurement;
		if (typeof r == "string" && r !== "") return r;
		let i = this.hass?.config?.unit_system?.temperature;
		return typeof i == "string" && i !== "" ? i : void 0;
	}
	_expandedSelectedSources(e) {
		if (e.kind !== "entity_state" || !e.entityId.startsWith("climate.")) return [this._sourceWithAttributeUnit(e)];
		let t = this.hass?.states[e.entityId];
		if (!t) return [this._sourceWithAttributeUnit(e)];
		let n = this._climateTemperatureUnit(e.entityId), r = Es.map((r) => {
			let i = Jt(t, [r]), a = {
				id: `attr:${e.entityId}:${r}`,
				kind: "entity_attribute",
				entityId: e.entityId,
				label: r,
				path: [r],
				valueType: r === "hvac_action" ? "string" : "number",
				unit: Ds.has(r) ? n : void 0,
				scalePreference: e.scalePreference
			}, o = i ?? a, s = Fs(e);
			return Ds.has(r) && n ? {
				...o,
				unit: n,
				group: s,
				scalePreference: e.scalePreference
			} : Ds.has(r) ? {
				...o,
				group: s,
				scalePreference: e.scalePreference
			} : {
				...o,
				scalePreference: e.scalePreference
			};
		});
		return [this._sourceWithAttributeUnit(e), ...r.map((e) => this._sourceWithAttributeUnit(e))];
	}
	_addSource(e) {
		if (this._resolved?.series.find((t) => t.id === e.id && t.forced === !1 && this._removedConfigSourceIds.includes(t.id))) {
			this._removedConfigSourceIds = this._removedConfigSourceIds.filter((t) => t !== e.id), this._hiddenSeriesIds = this._hiddenSeriesIds.filter((t) => t !== e.id);
			return;
		}
		if (e.kind === "entity_state") {
			this._setExplicitTargetEntity(e.entityId, !0, !1);
			return;
		}
		if (this._selectedSources.some((t) => t.id === e.id) || this._pendingAddedSources.some((t) => t.id === e.id) || (this._resolved?.series ?? []).some((t) => t.id === e.id)) return;
		let t = this._sourceWithAttributeUnit(e);
		this._pendingAddedSources = [...this._pendingAddedSources, t], this.dispatchEvent(new CustomEvent("series-added", {
			detail: { source: t },
			bubbles: !0,
			composed: !0
		})), this._sourceAddBatchTimer !== void 0 && clearTimeout(this._sourceAddBatchTimer), this._sourceAddBatchTimer = setTimeout(() => this._flushPendingAddedSources(), Zo);
	}
	_flushPendingAddedSources() {
		if (this._sourceAddBatchTimer = void 0, this._pendingAddedSources.length === 0) return;
		let e = new Set(this._selectedSources.map((e) => e.id)), t = this._pendingAddedSources.filter((t) => !e.has(t.id));
		this._pendingAddedSources = [], t.length !== 0 && (this._selectedSources = [...this._selectedSources, ...t], this.requestUpdate());
	}
	_removeSource(e) {
		let t = this._selectedSources.find((t) => t.id === e);
		if (this._pendingAddedSources = this._pendingAddedSources.filter((t) => t.id !== e), this._sourceSettingsSourceId === e && (this._sourceSettingsSourceId = void 0), this._activeResolvedSeries().find((t) => t.id === e && t.forced === !1)) this._removedConfigSourceIds = [...this._removedConfigSourceIds, e], this._hiddenSeriesIds = this._hiddenSeriesIds.filter((t) => t !== e), this._data.removeSources([e]), this.dispatchEvent(new CustomEvent("series-removed", {
			detail: { sourceId: e },
			bubbles: !0,
			composed: !0
		}));
		else if (e.startsWith("state:")) {
			let t = e.slice(6);
			V(this._selectedTargets).includes(t) && this._setExplicitTargetEntity(t, !1);
		} else t && !this._isDefaultSource(t) && (this._selectedSources = this._selectedSources.filter((t) => t.id !== e), this._hiddenSeriesIds = this._hiddenSeriesIds.filter((t) => t !== e), this.dispatchEvent(new CustomEvent("series-removed", {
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
		if (!V(this._selectedTargets).includes(e)) return;
		let n = Object.fromEntries(Object.entries({
			...this._targetSettings[e],
			...t
		}).filter(([, e]) => e !== void 0)), r = { ...this._targetSettings };
		Object.keys(n).length === 0 ? delete r[e] : r[e] = n, this._targetSettings = r;
	}
	_updateSourceSettings(e) {
		let t = this._sourceSettingsSourceId;
		t && (this._selectedSources = this._selectedSources.map((n) => n.id === t ? {
			...n,
			...e
		} : n), this.requestUpdate());
	}
	_onSourceDragStart(e, t) {
		let n = this._selectedSources.find((t) => t.id === e);
		!n || this._isDefaultSource(n) ? t.preventDefault() : (this._draggingSourceId = e, this._dragStartSourceIds = this._selectedSources.map((e) => e.id), this._dragDropCommitted = !1, t.dataTransfer?.setData("text/plain", e), t.dataTransfer && (t.dataTransfer.effectAllowed = "move"));
	}
	_onSourceDragEnd() {
		if (!this._dragDropCommitted && this._dragStartSourceIds) {
			let e = new Map(this._dragStartSourceIds.map((e, t) => [e, t]));
			this._selectedSources = [...this._selectedSources].sort((t, n) => (e.get(t.id) ?? 2 ** 53 - 1) - (e.get(n.id) ?? 2 ** 53 - 1));
		}
		this._draggingSourceId = void 0, this._dragStartSourceIds = void 0, this._dragDropCommitted = !1;
	}
	_onSourceDragOver(e, t) {
		t.preventDefault(), t.stopPropagation(), t.dataTransfer && (t.dataTransfer.dropEffect = "move");
		let n = this._draggingSourceId ?? t.dataTransfer?.getData("text/plain");
		n && this._previewSourceOrder(n, e);
	}
	_onSourceDrop(e, t) {
		t.preventDefault(), t.stopPropagation();
		let n = this._draggingSourceId ?? t.dataTransfer?.getData("text/plain");
		n && (this._previewSourceOrder(n, e), this._dragDropCommitted = !0, this.dispatchEvent(new CustomEvent("series-reordered", {
			detail: { sourceIds: this._selectedSources.map((e) => e.id) },
			bubbles: !0,
			composed: !0
		})), this.requestUpdate());
	}
	_previewSourceOrder(e, t) {
		if (e === t) return;
		let n = this._selectedSources.find((t) => t.id === e);
		if (!n || this._isDefaultSource(n)) return;
		let r = this._selectedSources.filter((t) => t.id !== e), i = t ? r.findIndex((e) => e.id === t) : r.length;
		if (i < 0) return;
		let a = [
			...r.slice(0, i),
			n,
			...r.slice(i)
		];
		a.map((e) => e.id).join("|") !== this._selectedSources.map((e) => e.id).join("|") && (this._selectedSources = a, this.requestUpdate());
	}
};
H([k({ attribute: !1 })], U.prototype, "hass", void 0), H([A()], U.prototype, "_targetSettings", void 0), H([k({ attribute: !1 })], U.prototype, "config", void 0), H([k({ attribute: !1 })], U.prototype, "entities", void 0), H([k({ attribute: !1 })], U.prototype, "attributeUnits", void 0), H([k({ type: Number })], U.prototype, "hours", void 0), H([k({ attribute: !1 })], U.prototype, "startDate", void 0), H([k({ attribute: !1 })], U.prototype, "endDate", void 0), H([k({
	type: Boolean,
	attribute: "show-date-picker"
})], U.prototype, "showDatePicker", void 0), H([k({
	type: Boolean,
	attribute: "show-entity-picker"
})], U.prototype, "showEntityPicker", void 0), H([k({
	type: Boolean,
	attribute: "show-import-button"
})], U.prototype, "showImportButton", void 0), H([k({
	type: Boolean,
	attribute: "show-export-button"
})], U.prototype, "showExportButton", void 0), H([k({
	type: Boolean,
	attribute: "show-time-range-selector"
})], U.prototype, "showTimeRangeSelector", void 0), H([k({
	type: Boolean,
	attribute: "show-line-mode-buttons"
})], U.prototype, "showLineModeButtons", void 0), H([k({
	type: Boolean,
	attribute: "show-legend"
})], U.prototype, "showLegend", void 0), H([k({
	type: Boolean,
	attribute: "show-tooltip"
})], U.prototype, "showTooltip", void 0), H([k({
	type: Boolean,
	attribute: "show-grid"
})], U.prototype, "showGrid", void 0), H([k({
	type: Boolean,
	attribute: "show-scale"
})], U.prototype, "showScale", void 0), H([k({
	type: Boolean,
	attribute: "auto-scale-split"
})], U.prototype, "autoScaleSplit", void 0), H([k({
	type: Boolean,
	attribute: "show-controls"
})], U.prototype, "showControls", void 0), H([k()], U.prototype, "width", void 0), H([k()], U.prototype, "height", void 0), H([k({ attribute: "line-mode" })], U.prototype, "lineMode", void 0), H([k({ attribute: "line-width" })], U.prototype, "lineWidth", void 0), H([k({ attribute: "background-color" })], U.prototype, "backgroundColor", void 0), H([k({ attribute: "graph-title" })], U.prototype, "graphTitle", void 0), H([k({ attribute: "title-font-family" })], U.prototype, "titleFontFamily", void 0), H([k({ attribute: "title-font-size" })], U.prototype, "titleFontSize", void 0), H([k({ attribute: "title-color" })], U.prototype, "titleColor", void 0), H([k()], U.prototype, "language", void 0), H([k({
	type: Boolean,
	attribute: "debug-performance"
})], U.prototype, "debugPerformance", void 0), H([k({
	type: Boolean,
	attribute: "tools-open"
})], U.prototype, "toolsOpen", void 0), H([A()], U.prototype, "_resolved", void 0), H([A()], U.prototype, "_hiddenSeriesIds", void 0), H([A()], U.prototype, "_rangeStart", void 0), H([A()], U.prototype, "_rangeEnd", void 0), H([A()], U.prototype, "_viewStart", void 0), H([A()], U.prototype, "_viewEnd", void 0), H([A()], U.prototype, "_liveNow", void 0), H([A()], U.prototype, "_datePickerReady", void 0), H([A()], U.prototype, "_entityComponentsReady", void 0), H([A()], U.prototype, "_targetPickerReady", void 0), H([A()], U.prototype, "_targetPickerLoadComplete", void 0), H([A()], U.prototype, "_runtimeLineMode", void 0), H([A()], U.prototype, "_attributeMenuOpen", void 0), H([A()], U.prototype, "_attributeSearch", void 0), H([A()], U.prototype, "_selectedEntityId", void 0), H([A()], U.prototype, "_path", void 0), H([A()], U.prototype, "_selectedSources", void 0), H([A()], U.prototype, "_selectedTargets", void 0), H([A()], U.prototype, "_removedConfigSourceIds", void 0), H([A()], U.prototype, "_scalePreferences", void 0), H([A()], U.prototype, "_customEntityIds", void 0), H([A()], U.prototype, "_entityPickerOpen", void 0), H([A()], U.prototype, "_datePickerOpen", void 0), H([A()], U.prototype, "_draggingSourceId", void 0), H([A()], U.prototype, "_draggingAxisSeriesId", void 0), H([A()], U.prototype, "_axisDropTarget", void 0), H([A()], U.prototype, "_sourceSettingsSourceId", void 0), H([A()], U.prototype, "_entityActionsEntityId", void 0), H([A()], U.prototype, "_pendingAddedSources", void 0), H([A()], U.prototype, "_importedDataActive", void 0), H([A()], U.prototype, "_containerWidth", void 0), H([A()], U.prototype, "_chartSurfaceHeight", void 0), H([A()], U.prototype, "_chartSurfaceConstrained", void 0);
var zs = "haBetterHistory", Bs = 50;
function Vs(e) {
	return e?.group ?? e?.scaleGroup;
}
var W = class extends Ie {
	constructor(...e) {
		super(...e), this.browserHistory = !0, this._selectedSources = [], this._selectedTargets = {}, this._attributeMenuOpen = !1, this._entityPickerOpen = !1, this._entitySearch = "", this._path = [], this._attributeSearch = "", this._componentsReady = !1, this._targetPickerReady = !1, this._targetPickerLoadComplete = !1, this._customEntityIds = [], this._browserHistoryInstanceId = `abh-picker-${Math.random().toString(36).slice(2)}`, this._lastPointerDownInside = !1, this._syncingBrowserHistory = !1, this._selectingEntityForAttributeMenu = !1, this._handleDocumentPointerDown = (e) => {
			this._lastPointerDownInside = this._isEventInsideAttributeOverlay(e), (this._attributeMenuOpen || this._sourceSettingsSourceId) && (this._lastPointerDownInside || (e.stopPropagation(), e.stopImmediatePropagation()));
		}, this._handleDocumentClick = (e) => {
			if (!this._attributeMenuOpen && !this._entityPickerOpen && !this._sourceSettingsSourceId) {
				this._lastPointerDownInside = !1;
				return;
			}
			let t = this._lastPointerDownInside;
			this._lastPointerDownInside = !1, t || this._isEventInsideAttributeOverlay(e) || (this._sourceSettingsSourceId ? (e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), this._sourceSettingsSourceId = void 0) : this._entityPickerOpen && !this._attributeMenuOpen ? this._closeBrowserHistoryLayer("target-picker", () => {
				this._entityPickerOpen = !1, this._entitySearch = "";
			}) : (e.preventDefault(), e.stopPropagation(), e.stopImmediatePropagation(), this._closeAttributeMenu()));
		}, this._handleBrowserPopState = (e) => {
			let t = this._browserHistoryEntry(e.state);
			this._syncingBrowserHistory = !0;
			try {
				if (!t) {
					this._closePickerOverlay();
					return;
				}
				this._entityPickerOpen = t.layer === "target-picker", this._attributeMenuOpen = t.layer === "attribute-picker", t.layer !== "attribute-picker" && (this._attributeSearch = "");
			} finally {
				this._syncingBrowserHistory = !1;
			}
		}, this._getItems = () => qa(this.hass), this._getAdditionalItems = (e) => {
			if (!this.hass || !e?.trim()) return [];
			let t = new Set(this._pickerEntities().map((e) => e.entity_id));
			return Za(qa(this.hass, Object.values(this.hass.states).filter((e) => e !== void 0).filter((e) => !t.has(e.entity_id))), e);
		};
	}
	static {
		this.styles = [aa, o`
      :host {
        display: block;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), document.addEventListener("pointerdown", this._handleDocumentPointerDown, !0), document.addEventListener("click", this._handleDocumentClick, !0), window.addEventListener("popstate", this._handleBrowserPopState), $a().then(() => {
			this._componentsReady = eo();
		}), ma().then((e) => {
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
		let t = e.composedPath(), n = this.renderRoot?.querySelector(".entity-menu[open], .entity-select-menu[open]");
		if (n && this._pathContainsElement(t, n)) return !0;
		let r = this.renderRoot?.querySelector(".target-picker, .entity-trigger");
		if (r && this._pathContainsElement(t, r) || Array.from(this.renderRoot?.querySelectorAll(".target-chip") ?? []).some((e) => this._pathContainsElement(t, e))) return !0;
		let i = this.renderRoot?.querySelector("[data-source-settings-popover]");
		if (i && this._pathContainsElement(t, i)) return !0;
		if (this._sourceSettingsSourceId) {
			let e = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((e) => e.dataset.sourceId === this._sourceSettingsSourceId);
			if (e && this._pathContainsElement(t, e)) return !0;
		}
		for (let e of t) {
			if (e === this) break;
			if (!(e instanceof HTMLElement)) continue;
			let t = e.localName;
			if (t === "ha-generic-picker" || t === "ha-target-picker" || t === "ha-combo-box" || t === "ha-picker-combo-box" || t === "wa-popover" || t === "vaadin-combo-box-overlay" || t === "mwc-menu-surface" || t === "md-menu") return !0;
		}
		return !1;
	}
	_pathContainsElement(e, t) {
		return e.some((e) => e instanceof Node && t.contains(e));
	}
	_positionEntityMenu() {
		let e = this.renderRoot?.querySelector(".target-picker, .entity-trigger"), t = this.renderRoot?.querySelector(".entity-menu[open], .entity-select-menu[open]");
		if (!e || !t) return;
		t.style.top = "0", t.style.left = "0", t.style.right = "", t.style.width = "", t.style.maxHeight = "";
		let n = t.getBoundingClientRect(), r = e.getBoundingClientRect(), i = this.getBoundingClientRect(), a = i.left + 8, o = i.right - 8, s = o - a, c = Math.min(420, s);
		t.style.width = `${c}px`;
		let l;
		window.matchMedia("(hover: hover) and (pointer: fine)").matches ? (l = r.left, l = Math.min(l, o - c), l = Math.max(l, a)) : (l = a, t.style.width = `${s}px`);
		let u = window.visualViewport, d = u?.offsetTop ?? 0, f = d + (u?.height ?? window.innerHeight) - 8 - r.bottom - 6, p = r.top - d - 8 - 6, m = t.classList.contains("entity-select-menu") ? 360 : 420, h = f < Math.min(t.scrollHeight || t.offsetHeight || m, m) && p > f, g = Math.min(Math.max(h ? p : f, 120), m), _ = h ? Math.max(d + 8, r.top - 6 - g) : r.bottom + 6;
		t.style.maxHeight = `${g}px`, t.style.top = `${_ - n.top}px`, t.style.left = `${l - n.left}px`, t.style.right = "";
	}
	_positionSourceSettingsPopover() {
		let e = this._sourceSettingsSourceId;
		if (!e) return;
		let t = this.renderRoot?.querySelector("[data-source-settings-popover]"), n = Array.from(this.renderRoot?.querySelectorAll(".source-chip") ?? []).find((t) => t.dataset.sourceId === e);
		if (!t || !n) return;
		t.style.top = "0", t.style.left = "0", t.style.right = "";
		let r = t.getBoundingClientRect(), i = n.getBoundingClientRect(), a = this.getBoundingClientRect(), o = Math.min(280, Math.max(220, a.width - 16));
		t.style.width = `${o}px`;
		let s = a.left + 8, c = a.right - 8, l = Math.max(s, Math.min(i.left, c - o)), u = i.bottom + 6, d = i.top - t.offsetHeight - 6, f = u + t.offsetHeight <= window.innerHeight - 8 ? u : Math.max(8, d);
		t.style.left = `${l - r.left}px`, t.style.top = `${f - r.top}px`;
	}
	_browserHistoryEntry(e = window.history.state) {
		let t = typeof e == "object" && e ? e[zs] : void 0;
		if (typeof t != "object" || !t) return;
		let n = t;
		if (n.instanceId === this._browserHistoryInstanceId && (n.layer === "target-picker" || n.layer === "attribute-picker")) return {
			instanceId: n.instanceId,
			layer: n.layer
		};
	}
	_browserHistoryState(e) {
		return {
			...typeof window.history.state == "object" && window.history.state !== null ? window.history.state : {},
			[zs]: {
				instanceId: this._browserHistoryInstanceId,
				layer: e
			}
		};
	}
	_pushBrowserHistoryLayer(e) {
		this.browserHistory && (this._syncingBrowserHistory || this._browserHistoryEntry()?.layer !== e && (Sa() || window.history.pushState(this._browserHistoryState(e), "", window.location.href)));
	}
	_replaceBrowserHistoryLayer(e) {
		this.browserHistory && (this._syncingBrowserHistory || Sa() || window.history.replaceState(this._browserHistoryState(e), "", window.location.href));
	}
	_closeBrowserHistoryLayer(e, t) {
		this.browserHistory && !this._syncingBrowserHistory && this._browserHistoryEntry()?.layer === e ? window.history.back() : t();
	}
	_pickerEntities() {
		return this.hass ? this._customEntityIds.filter((e) => typeof e == "string" && e !== "").filter((e, t, n) => n.indexOf(e) === t).map((e) => this.hass?.states[e]).filter((e) => e !== void 0) : [];
	}
	_onEntitySelected(e) {
		this._selectingEntityForAttributeMenu = !0, new Set(this._pickerEntities().map((e) => e.entity_id)).has(e) || (this._customEntityIds = [...this._customEntityIds, e]), this._selectedEntityId = e, this._entitySearch = "", this._path = [], this._attributeSearch = "", this._entityPickerOpen = !1, this._attributeMenuOpen = !0, this._browserHistoryEntry()?.layer === "target-picker" ? this._replaceBrowserHistoryLayer("attribute-picker") : this._pushBrowserHistoryLayer("attribute-picker"), queueMicrotask(() => {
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
		t && (this._selectedSources = this._selectedSources.map((n) => n.id === t ? {
			...n,
			...e
		} : n));
	}
	_confirm() {
		let e = this.hass ? [...Pa(this.hass, this._selectedTargets), ...this._selectedSources] : [...this._selectedSources], t = /* @__PURE__ */ new Set(), n = e.filter((e) => !t.has(e.id) && (t.add(e.id), !0));
		this.dispatchEvent(new CustomEvent("sources-confirmed", {
			detail: { sources: n },
			bubbles: !0,
			composed: !0
		})), this._selectedTargets = {}, this._selectedSources = [], this._selectedEntityId = void 0, this._path = [], this._entitySearch = "", this._attributeSearch = "";
	}
	render() {
		return !this._componentsReady || !this._targetPickerLoadComplete ? E`` : E`
      ${to({
			hass: this.hass,
			menuOpen: this._attributeMenuOpen,
			entityPickerOpen: this._entityPickerOpen,
			selectedEntityId: this._selectedEntityId,
			entitySearch: this._entitySearch,
			path: this._path,
			selectedSources: this._selectedSources,
			targetSelection: this._selectedTargets,
			targetPickerReady: this._targetPickerReady,
			targetEntityIds: this.hass ? Na(this.hass, this._selectedTargets) : [],
			explicitTargetEntityIds: V(this._selectedTargets),
			draggingSourceId: void 0,
			resolved: void 0,
			loading: !1,
			attributeSearch: this._attributeSearch,
			getItems: this._getItems,
			getAdditionalItems: this._getAdditionalItems,
			onEntityPickerOpened: () => {
				(!this._entityPickerOpen || this._attributeMenuOpen) && (this._entityPickerOpen = !0, this._attributeMenuOpen = !1, this._pushBrowserHistoryLayer("target-picker"), this._targetPickerReady || ma().then((e) => {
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
			onSourceDragStart: () => {},
			onSourceDragOver: () => {},
			onSourceDragEnd: () => {},
			onSourceDrop: () => {},
			sourceSettingsSourceId: this._sourceSettingsSourceId,
			sourceSettingsUnit: this._sourceSettingsSource()?.unit,
			sourceSettingsGroup: Vs(this._sourceSettingsSource()),
			sourceSettingsNumeric: this._sourceSettingsSource()?.valueType === "number",
			sourceSettingsDecimals: this._sourceSettingsSource()?.decimals,
			onSourceSettingsDecimalsChanged: (e) => this._updateSourceSettings({ decimals: ci(e) }),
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
      ${this._targetPickerReady && (!Da(this._selectedTargets) || this._selectedSources.length > 0) ? E`<button class="target-picker-done" @click=${() => this._confirm()}>${z(this.hass, "done")}</button>` : E``}
    `;
	}
	_onTargetSelectionChanged(e) {
		let t = new Set(V(this._selectedTargets)), n = B(e), r = V(n).filter((e) => !t.has(e)), i = r.length === 1 && !ja(this._selectedTargets, n) ? r[0] : void 0, a = i ? B({
			...n,
			entity_id: V(n).filter((e) => e !== i)
		}) : n;
		this._selectedTargets = a, i && (this._pendingAttributeEntityId = i, this._schedulePendingAttributeMenu());
	}
	_openPendingAttributeMenu() {
		let e = this._pendingAttributeEntityId;
		return e ? (this._pendingAttributeEntityId = void 0, this._entityPickerOpen = !1, this._onEntitySelected(e), !0) : !1;
	}
	_schedulePendingAttributeMenu() {
		this._pendingAttributeEntityId && (this._pendingAttributeOpenTimer !== void 0 && clearTimeout(this._pendingAttributeOpenTimer), this._pendingAttributeOpenTimer = setTimeout(() => {
			this._pendingAttributeOpenTimer = void 0, this._openPendingAttributeMenu();
		}, Bs));
	}
	_setExplicitTargetEntity(e, t, n = !0) {
		let r = V(this._selectedTargets), i = t ? [.../* @__PURE__ */ new Set([...r, e])] : r.filter((t) => t !== e);
		this._selectedTargets = B({
			...this._selectedTargets,
			entity_id: i
		}), n && t && (this._pendingAttributeEntityId = e, this._schedulePendingAttributeMenu());
	}
};
H([k({ attribute: !1 })], W.prototype, "hass", void 0), H([k({ attribute: !1 })], W.prototype, "initialSources", void 0), H([k({
	type: Boolean,
	attribute: "browser-history"
})], W.prototype, "browserHistory", void 0), H([A()], W.prototype, "_selectedSources", void 0), H([A()], W.prototype, "_selectedTargets", void 0), H([A()], W.prototype, "_attributeMenuOpen", void 0), H([A()], W.prototype, "_entityPickerOpen", void 0), H([A()], W.prototype, "_selectedEntityId", void 0), H([A()], W.prototype, "_entitySearch", void 0), H([A()], W.prototype, "_path", void 0), H([A()], W.prototype, "_attributeSearch", void 0), H([A()], W.prototype, "_componentsReady", void 0), H([A()], W.prototype, "_targetPickerReady", void 0), H([A()], W.prototype, "_targetPickerLoadComplete", void 0), H([A()], W.prototype, "_customEntityIds", void 0), H([A()], W.prototype, "_sourceSettingsSourceId", void 0), customElements.get("abh-series-picker") || customElements.define("abh-series-picker", W);
function Hs(e = "ha-better-history") {
	customElements.get(e) || customElements.define(e, U);
}
// node_modules/@vtherm/dashboard-sdk/dist/types.js
var Us = [
	"top_tab",
	"tab_page",
	"global_page",
	"global_widget",
	"general_config",
	"thermostat_config",
	"thermostat_widget"
], Ws = [
	1,
	2,
	3,
	"full"
], Gs = [
	1,
	2,
	3
], Ks = class extends Error {
	issues;
	constructor(e) {
		super(`The plugin definition is not valid:\n${e.map((e) => `  ${e.path}: ${e.message}`).join("\n")}`), this.name = "UiPluginValidationError", this.issues = e;
	}
}, qs = [
	"top_tab",
	"tab_page",
	"global_page",
	"general_config",
	"thermostat_config"
], Js = [
	"tab_page",
	"global_page",
	"global_widget",
	"general_config",
	"thermostat_config",
	"thermostat_widget"
], Ys = [
	"first",
	"last",
	"before",
	"after",
	"replace",
	"remove"
], Xs = [
	"order",
	"priority",
	"position",
	"weight"
];
function G(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Zs(e) {
	return typeof e == "string" && e.trim() !== "";
}
function K(e) {
	return typeof e == "string" ? JSON.stringify(e) : String(e);
}
function Qs(e, t, n) {
	if (!G(e)) return n.push({
		path: t,
		message: "The placement must be an object with one form: first, last, before, after, replace or remove"
	}), !1;
	let r = Object.keys(e), i = r.filter((e) => !Ys.includes(e));
	for (let e of i) n.push({
		path: `${t}.${e}`,
		message: `Unknown placement form '${e}', expected one of ${Ys.join(", ")}. A numeric order is not supported`
	});
	let a = r.filter((e) => Ys.includes(e));
	if (a.length !== 1) return n.push({
		path: t,
		message: `A placement has exactly one form, found ${a.length === 0 ? "none" : a.join(" and ")}`
	}), !1;
	let o = a[0], s = e[o];
	return (o === "first" || o === "last") && s !== !0 ? (n.push({
		path: `${t}.${o}`,
		message: `The value of '${o}' must be true, got ${K(s)}`
	}), !1) : o !== "first" && o !== "last" && !Zs(s) ? (n.push({
		path: `${t}.${o}`,
		message: `The value of '${o}' must be the identifier of a contribution, got ${K(s)}`
	}), !1) : i.length === 0;
}
function $s(e, t, n, r) {
	t in e && !Zs(e[t]) && r.push({
		path: `${n}.${t}`,
		message: `'${t}' must be a non-empty string, got ${K(e[t])}`
	});
}
function ec(e, t, n, r, i) {
	Zs(e[t]) || r.push({
		path: `${n}.${t}`,
		message: `'${t}' is required: ${i}`
	});
}
var tc = ["general_config", "thermostat_config"];
function nc(e, t, n, r) {
	tc.includes(e) ? t !== "component" && t !== "dashboard" && r.push({
		path: n,
		message: `'save_actions' must be "component" or "dashboard", got ${K(t)}`
	}) : r.push({
		path: n,
		message: `'save_actions' is only accepted by the contributions of ${tc.join(" and ")}`
	});
}
function rc(e, t, n, r, i) {
	tc.includes(e) ? i !== void 0 && r.push({
		path: `${n}.${t}`,
		message: i
	}) : r.push({
		path: `${n}.${t}`,
		message: `'${t}' is only accepted by the contributions of ${tc.join(" and ")}`
	});
}
var ic = ["global_widget", "thermostat_widget"], ac = ["columns", "rows"];
function oc(e, t, n, r) {
	if (!ic.includes(e)) r.push({
		path: n,
		message: `'size' is only accepted by the contributions of ${ic.join(" and ")}`
	});
	else if (!G(t)) r.push({
		path: n,
		message: `'size' must be an object with 'columns' and 'rows', got ${K(t)}`
	});
	else {
		for (let e of Object.keys(t).filter((e) => !ac.includes(e))) r.push({
			path: `${n}.${e}`,
			message: `Unknown key '${e}' of 'size', expected ${ac.join(" or ")}`
		});
		"columns" in t && !Ws.includes(t.columns) && r.push({
			path: `${n}.columns`,
			message: `'columns' must be 1, 2, 3 or "full", got ${K(t.columns)}`
		}), "rows" in t && !Gs.includes(t.rows) && r.push({
			path: `${n}.rows`,
			message: `'rows' must be 1, 2 or 3, got ${K(t.rows)}`
		});
	}
}
function sc(e, t, n, r, i) {
	if (!G(n)) {
		i.push({
			path: r,
			message: "A contribution must be an object"
		});
		return;
	}
	let a = `${e}.`, o = n.id;
	Zs(o) ? o.startsWith(a) && o.length !== a.length || i.push({
		path: `${r}.id`,
		message: `The identifier ${K(o)} must start with the identifier of the plugin and a dot, followed by a name (${a}<name>)`
	}) : i.push({
		path: `${r}.id`,
		message: "'id' is required and must be a non-empty string"
	});
	for (let e of Xs) e in n && i.push({
		path: `${r}.${e}`,
		message: "A numeric order is not supported, declare the position with 'placement'"
	});
	let s = !1;
	return "placement" in n && (Qs(n.placement, `${r}.placement`, i), s = G(n.placement) && "remove" in n.placement), "on_missing" in n && n.on_missing !== "last" && n.on_missing !== "skip" && i.push({
		path: `${r}.on_missing`,
		message: `'on_missing' must be "last" or "skip", got ${K(n.on_missing)}`
	}), "visible" in n && typeof n.visible != "function" && i.push({
		path: `${r}.visible`,
		message: "'visible' must be a function"
	}), s || (qs.includes(t) && ec(n, "title", r, i, "the key of the title in the translation catalog of the plugin"), Js.includes(t) && ec(n, "component", r, i, "the tag name of the custom element"), t === "tab_page" && ec(n, "tab", r, i, "the identifier of the top tab where the entry is shown"), t === "top_tab" && "zone" in n && n.zone !== "start" && n.zone !== "end" && i.push({
		path: `${r}.zone`,
		message: `'zone' must be "start" or "end", got ${K(n.zone)}`
	}), "save_actions" in n && nc(t, n.save_actions, `${r}.save_actions`, i), "status" in n && rc(t, "status", r, i, typeof n.status == "function" ? void 0 : "'status' must be a function"), "feature" in n && rc(t, "feature", r, i, Zs(n.feature) ? void 0 : "'feature' must be a non-empty string: the key of the value that turns the feature on"), "size" in n && oc(t, n.size, `${r}.size`, i), $s(n, "icon", r, i), $s(n, "group", r, i)), Zs(o) ? o : void 0;
}
function cc(e) {
	let t = [];
	if (!G(e)) return [{
		path: "definition",
		message: "The definition must be an object with an 'id' and 'contributions'"
	}];
	let n = e.id;
	Zs(n) || t.push({
		path: "id",
		message: "'id' is required and must be a non-empty string"
	});
	let r = e.translations;
	G(r) && G(r.english) || t.push({
		path: "translations",
		message: "'translations' is required and must be made with defineTranslations: a plugin needs at least an English catalog"
	});
	let i = e.contributions;
	if (!G(i)) return t.push({
		path: "contributions",
		message: "'contributions' is required and must be an object with the contributions by hook"
	}), t;
	for (let [e, r] of Object.entries(i)) {
		if (!Us.includes(e)) {
			t.push({
				path: `contributions.${e}`,
				message: `Unknown hook '${e}', expected one of ${Us.join(", ")}`
			});
			continue;
		}
		if (!Array.isArray(r)) {
			t.push({
				path: `contributions.${e}`,
				message: "The contributions of a hook must be a list"
			});
			continue;
		}
		let i = /* @__PURE__ */ new Map();
		r.forEach((r, a) => {
			let o = `contributions.${e}[${a}]`, s = sc(Zs(n) ? n : "", e, r, o, t);
			if (s !== void 0) {
				let n = i.get(s);
				n === void 0 ? i.set(s, a) : t.push({
					path: `${o}.id`,
					message: `The identifier ${K(s)} is already used by contributions.${e}[${n}]`
				});
			}
		});
	}
	return t;
}
function lc(e) {
	let t = cc(e);
	if (t.length > 0) throw new Ks(t);
}
// node_modules/@vtherm/dashboard-sdk/dist/registry.js
var uc = class extends Error {
	constructor() {
		super("The Versatile Thermostat dashboard was not found in this page: window.VThermUiPluginRegistry is missing. A plugin module must be loaded by the dashboard."), this.name = "DashboardNotFoundError";
	}
}, dc = "VThermUiPluginRegistry";
function fc() {
	let e = globalThis[dc];
	if (e === void 0) throw new uc();
	return e;
}
function pc(e) {
	lc(e), fc().register(e);
}
// node_modules/@vtherm/dashboard-sdk/dist/translations.js
function mc(e) {
	return e.trim().toLowerCase().replace(/_/g, "-");
}
function hc(e) {
	let t = mc(e), n = t.split("-")[0] ?? t;
	return [...new Set([
		t,
		n,
		"en"
	].filter((e) => e !== ""))];
}
function gc(e) {
	return typeof e == "function";
}
function _c(e) {
	let t = Object.keys(e), n = e.default, r = Object.prototype.toString.call(e) === "[object Module]" && "default" in e, i = t.length === 1 && t[0] === "default" && typeof n == "object" && !!n && typeof n.other != "string";
	return r || i ? n : e;
}
function vc(e, t, n) {
	return e[new Intl.PluralRules(t).select(n)] ?? e.other;
}
function yc(e, t = {}) {
	let n = /* @__PURE__ */ new Map([["en", e]]), r = /* @__PURE__ */ new Map();
	for (let [e, i] of Object.entries(t)) gc(i) ? r.set(mc(e), i) : n.set(mc(e), i);
	let i = [], a = /* @__PURE__ */ new Set(), o = "en", s = (e) => {
		let t = `${e.code}|${e.language}|${e.key}|${e.detail ?? ""}`;
		a.has(t) || (a.add(t), i.push(e));
	}, c = (e, t, r = {}) => {
		let i = hc(e);
		for (let a of i) {
			let o = n.get(a)?.[t];
			if (o === void 0) continue;
			a === "en" && i.some((e) => e !== "en" && n.has(e)) && s({
				code: "fallback",
				language: e,
				key: t
			});
			let c;
			if (typeof o == "string") c = o;
			else {
				let n = r.count;
				typeof n != "number" && s({
					code: "missing_param",
					language: e,
					key: t,
					detail: "count"
				}), c = vc(o, a, typeof n == "number" ? n : NaN);
			}
			return c.replace(/\{(\w+)\}/g, (n, i) => {
				let a = r[i];
				return a === void 0 ? (s({
					code: "missing_param",
					language: e,
					key: t,
					detail: i
				}), n) : String(a);
			});
		}
		return s({
			code: "missing_key",
			language: e,
			key: t
		}), t;
	};
	return {
		english: e,
		catalogs: t,
		t: (e, t) => c(o, e, t),
		get language() {
			return o;
		},
		async setLanguage(e) {
			o = e, await Promise.all(hc(e).filter((e) => r.has(e) && !n.has(e)).map(async (e) => {
				try {
					let t = await r.get(e)();
					n.set(e, _c(t));
				} catch (t) {
					r.delete(e), s({
						code: "load_failed",
						language: e,
						key: "",
						detail: t instanceof Error ? t.message : String(t)
					});
				}
			}));
		},
		resolve: c,
		get warnings() {
			return i;
		}
	};
}
var bc = Object.freeze({
	deviceId: void 0,
	entities: Object.freeze([]),
	climate: void 0,
	byKey: Object.freeze({})
});
function xc(e, t) {
	let n = e.devices, r = e.entities;
	if (n === void 0 || r === void 0 || typeof t != "string" || t === "") return bc;
	let i = Object.values(n).find((e) => (e.identifiers ?? []).some((e) => e[0] === "versatile_thermostat" && e[1] === t));
	if (i === void 0) return bc;
	let a = [], o = {}, s;
	for (let e of Object.values(r)) {
		if (e.device_id !== i.id) continue;
		let t = e.entity_id.slice(0, Math.max(0, e.entity_id.indexOf("."))), n = typeof e.translation_key == "string" && e.translation_key !== "" ? e.translation_key : void 0;
		a.push({
			entityId: e.entity_id,
			domain: t,
			translationKey: n,
			platform: e.platform
		}), n !== void 0 && !(n in o) && (o[n] = e.entity_id), t === "climate" && s === void 0 && (s = e.entity_id);
	}
	return {
		deviceId: i.id,
		entities: a,
		climate: s,
		byKey: o
	};
}
// node_modules/@vtherm/dashboard-sdk/dist/fields.js
var Sc = ["sensor", "binary_sensor"];
function Cc(e) {
	let t = e.domains ?? [], n = e.device_classes ?? [];
	if (n.length === 0) return t.length === 0 ? void 0 : [{ domain: [...t] }];
	let r = e.device_class_domains ?? Sc, i = t.length === 0 ? [...r] : t.filter((e) => r.includes(e)), a = t.filter((e) => !r.includes(e));
	return [...i.length === 0 ? [] : [{
		domain: i,
		device_class: [...n]
	}], ...a.length === 0 ? [] : [{ domain: a }]];
}
function wc(e, t) {
	return t === void 0 ? {} : { [e]: t };
}
function Tc(e) {
	switch (e.type) {
		case "boolean": return { boolean: {} };
		case "number":
		case "integer": return { number: {
			...wc("min", e.min),
			...wc("max", e.max),
			step: e.step ?? (e.type === "integer" ? 1 : "any"),
			mode: "box",
			...wc("unit_of_measurement", e.unit)
		} };
		case "text": return { text: e.multiline === !0 ? { multiline: !0 } : {} };
		case "text_list": return { text: { multiple: !0 } };
		case "entity": return { entity: { ...wc("filter", Cc(e)) } };
		case "entity_list": return { entity: {
			multiple: !0,
			reorder: e.reorder ?? !0,
			...wc("filter", Cc(e))
		} };
		case "select": return { select: {
			options: e.options.map((e) => ({
				value: e.value,
				label: e.label
			})),
			mode: e.mode ?? "dropdown"
		} };
		case "duration": return { duration: {} };
		case "time": return { time: {} };
		case "template": return { template: {} };
	}
}
// node_modules/@vtherm/dashboard-sdk/dist/ha-controls.js
var Ec = [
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
], Dc = /* @__PURE__ */ new Set([
	"ha-progress-button",
	"ha-list-base",
	"ha-list-item-button"
]), Oc = () => Ec.filter((e) => !Dc.has(e)), kc = ["ha-spinner", "ha-circular-progress"], Ac = [
	"home-assistant",
	"home-assistant-main",
	"partial-panel-resolver"
], jc;
function Mc(e = customElements) {
	let t = [...Ec, ...kc], n = Object.fromEntries(t.map((t) => [t, e.get(t) !== void 0]));
	return {
		loaded: n["ha-selector"],
		defined: n,
		spinner: kc.find((e) => n[e])
	};
}
var Nc = (e) => Oc().every((t) => e.defined[t]) && e.spinner !== void 0, Pc = (e) => new Promise((t) => setTimeout(t, e));
async function Fc(e) {
	try {
		let t = document.createElement("partial-panel-resolver");
		if (typeof t.getRoutes != "function") return;
		await t.getRoutes([{
			component_name: "config",
			url_path: "a"
		}]).routes?.a?.load?.(), await e.whenDefined("ha-panel-config"), await document.createElement("ha-panel-config").routerOptions?.routes?.automation?.load?.();
	} catch {}
}
async function Ic(e, t) {
	let n = Mc(e);
	if (Nc(n) || !Ac.some((t) => e.get(t) !== void 0)) return n;
	let r = Oc().filter((e) => !n.defined[e]), i = Promise.all(r.map((t) => e.whenDefined(t)));
	return await Promise.race([i, Pc(t)]), Mc(e).loaded || (await Fc(e), await Promise.race([e.whenDefined("ha-selector"), Pc(t / 2)])), Mc(e);
}
function Lc(e = {}) {
	return jc ??= Ic(e.registry ?? customElements, e.timeout ?? 1e4);
}
var Rc = "smartpi", zc = /* @__PURE__ */ new Set([
	"inactive",
	"unknown",
	"unavailable"
]);
function Bc(e) {
	return e?.proportional_function === Rc;
}
function q(e) {
	return typeof e == "object" && e && !Array.isArray(e) ? e : void 0;
}
function J(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : void 0;
}
function Y(e) {
	return typeof e == "string" && e !== "" ? e : void 0;
}
function Vc(e, t) {
	let n = xc(e, t), r = n.entities.find((e) => e.domain === "sensor" && e.platform === "vtherm_smartpi")?.entityId;
	if (r !== void 0) return {
		climate: n.climate,
		sensor: r
	};
	let i = q(e.states[n.climate ?? ""]?.attributes.specific_states);
	return {
		climate: n.climate,
		sensor: Y(i?.regulation_diagnostics)
	};
}
function Hc(e, t, n) {
	return Bc(n) && Vc(e, t).sensor !== void 0;
}
function Uc(e) {
	if (e === void 0 || zc.has(e.state)) return;
	let t = q(e.attributes.live);
	if (t === void 0) return;
	let n = q(t.summary), r = q(t.learning), i = q(t.power), a = q(t.temperature), o = q(t.calibration);
	return {
		step: Y(n?.step),
		progress: J(n?.step_progress_percent),
		activity: Y(n?.activity),
		waitingFor: Y(n?.waiting_for),
		stage: Y(r?.stage),
		pulsesDone: J(q(r?.start)?.pulses_done),
		powerPercent: J(i?.applied_percent),
		indoor: J(a?.indoor),
		setpoint: J(a?.setpoint),
		calibrationState: Y(o?.state),
		calibrationAutomatic: typeof o?.automatic == "boolean" ? o.automatic : void 0,
		calibrationWaitingReason: Y(o?.waiting_reason)
	};
}
var Wc = 60, Gc = "bootstrap";
function Kc(e) {
	return e === void 0 ? void 0 : e * Wc;
}
function qc(e) {
	let t = e?.interruptions, n = Array.isArray(t) ? t.flatMap((e) => {
		let t = q(e), n = Y(t?.reason);
		return n === void 0 ? [] : [{
			reason: n,
			at: Y(t?.at)
		}];
	}) : void 0;
	return {
		result: Y(e?.result),
		responseConfirmed: typeof e?.response_confirmed == "boolean" ? e.response_confirmed : void 0,
		responsesRead: J(e?.responses_read),
		heatingRateReading: Y(e?.heating_rate_reading),
		pulsesDone: J(e?.pulses_done),
		interruptions: n,
		automaticStatus: Y(e?.automatic_status),
		lastTime: Y(e?.last_time)
	};
}
function Jc(e) {
	let t = q(e?.attributes.live);
	if (t === void 0) return;
	let n = q(t.model), r = q(t.learning), i = n?.tau_reliable === !0, a = J(n?.tau_min), o = Y(r?.stage) === Gc;
	return {
		a: Kc(J(n?.a)),
		b: Kc(J(n?.b)),
		tauHours: i && a !== void 0 ? a / 60 : void 0,
		tauReliable: i,
		deadTimeSeconds: J(n?.dead_time_s),
		responseSeconds: J(n?.response_time_constant_s),
		blockReason: Y(r?.block_reason),
		countA: J(r?.[o ? "emea_samples_a" : "accepted_updates_a"]),
		countB: J(r?.[o ? "emea_samples_b" : "accepted_updates_b"]),
		targetA: J(r?.[o ? "bootstrap_target_a" : "history_target"]),
		targetB: J(r?.[o ? "bootstrap_target_b" : "history_target"]),
		calibration: qc(q(t.calibration))
	};
}
function Yc(e) {
	return {
		hours: 24,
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
		series: e
	};
}
function Xc(e, t, n, r, i = {}) {
	return {
		entity: e,
		attribute: ["history", ...t.split("/")],
		label: n,
		group: r,
		forced: !0,
		...i
	};
}
function Zc(e, t) {
	return {
		model: Yc([
			Xc(e, "model/a", t.a, "coefficients", {
				unit: "°C/h",
				multiplier: Wc
			}),
			Xc(e, "model/b", t.b, "coefficients", {
				unit: "h⁻¹",
				multiplier: Wc
			}),
			Xc(e, "learning/stage", t.stage, "coefficients"),
			Xc(e, "learning/block_reason", t.block, "coefficients")
		]),
		gains: Yc([Xc(e, "control/kp", t.kp, "gains", { unit: "1/°C" }), Xc(e, "control/ki", t.ki, "gains", { unit: "1/(°C·min)" })]),
		integral: Yc([Xc(e, "temperature/integral_error", t.integral, "integral", { unit: "°C·min" })])
	};
}
function Qc(e) {
	return e.config?.unit_system?.temperature ?? "°C";
}
function $c(e) {
	return e.locale?.language ?? e.language;
}
function X(e, t, n, r = !1) {
	if (e === void 0 || !Number.isFinite(e)) return "—";
	let i = {
		minimumFractionDigits: n,
		maximumFractionDigits: n
	};
	r && (i.signDisplay = "exceptZero");
	try {
		return new Intl.NumberFormat($c(t), i).format(e);
	} catch {
		return e.toFixed(n);
	}
}
function el(e, t) {
	let n = X(e, t, 0);
	return n === "—" ? n : `${n} %`;
}
function tl(e, t, n, r = !1) {
	let i = X(e, t, n, r);
	return i === "—" ? i : `${i} ${Qc(t)}`;
}
function nl(e, t) {
	let n = X(e === void 0 ? void 0 : Math.abs(e), t, 2);
	return n === "—" ? n : `±${n} ${Qc(t)}`;
}
function rl(e, t) {
	return e === void 0 || t === void 0 ? void 0 : e - t;
}
function il(e, t) {
	if (e === void 0) return "—";
	let n = new Date(e);
	if (Number.isNaN(n.getTime())) return e;
	try {
		return new Intl.DateTimeFormat($c(t), {
			dateStyle: "medium",
			timeStyle: "short"
		}).format(n);
	} catch {
		return e;
	}
}
var al = yc({
	"widget.status.title": "SmartPI",
	"widget.heating.title": "Heating",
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
	"label.right_now": "Right now",
	"label.waiting": "What SmartPI is waiting for",
	"action.resume": "Resume learning",
	"resume.error": "Learning could not be resumed.",
	"status.unavailable": "Diagnostics unavailable",
	"common.unavailable": "unavailable",
	"activity.off": "Thermostat off",
	"activity.no_temperature": "Waiting for the room temperature",
	"activity.calibration": "Calibration in progress",
	"activity.measurement": "Measurement pulse in progress",
	"activity.discovery": "On/off heating (discovery)",
	"activity.cut": "Heating cut: the room is above the setpoint",
	"activity.full": "Full power to reach the setpoint",
	"activity.at_setpoint": "At the setpoint, holding",
	"activity.approaching": "Moving toward the setpoint",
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
	"heating.power": "Heating power",
	"heating.deviation": "Deviation from setpoint",
	"heating.typical": "Typical deviation (24 h)",
	"heating.overshoot": "Largest overshoot (24 h)",
	"heating.tooltip": "Outside setpoint changes, until the room reaches the new setpoint",
	"heating.none": "none",
	"heating.not_enough": "Not enough settled time yet",
	"heating.after_discovery": "Summary available after the discovery",
	"heating.history_unavailable": "History unavailable",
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
	"common.yes": "Yes",
	"common.no": "No",
	"calibration.indicator.automatic": "Automatic calibration",
	"calibration.indicator.requested": "Calibration requested",
	"calibration.indicator.unknown": "Calibration",
	"calibration.step.waiting": "waiting between two pulses",
	"calibration.step.rest": "resting before a pulse",
	"calibration.step.full_power": "full power pulse",
	"calibration.step.stop": "heating stopped",
	"calibration.wait.learning_blocked": "learning blocked",
	"calibration.wait.quiet_night": "waiting for a quiet night",
	"calibration.wait.steady_setpoint": "setpoint changed less than an hour ago",
	"calibration.wait.setpoint_history": "setpoint changes at these hours on the previous days",
	"calibration.wait.heating_cut": "heating cut expected",
	"calibration.wait.pulse_rules": "start conditions of the pulse not met",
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
}, {
	fr: {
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
		"common.yes": "Oui",
		"common.no": "Non",
		"calibration.indicator.automatic": "Calibration automatique",
		"calibration.indicator.requested": "Calibration demandée",
		"calibration.indicator.unknown": "Calibration",
		"calibration.step.waiting": "attente entre deux impulsions",
		"calibration.step.rest": "repos avant une impulsion",
		"calibration.step.full_power": "impulsion à pleine puissance",
		"calibration.step.stop": "chauffage arrêté",
		"calibration.wait.learning_blocked": "apprentissage bloqué",
		"calibration.wait.quiet_night": "attente d'une nuit calme",
		"calibration.wait.steady_setpoint": "consigne changée il y a moins d'une heure",
		"calibration.wait.setpoint_history": "changements de consigne à ces heures les jours précédents",
		"calibration.wait.heating_cut": "coupure de chauffage prévue",
		"calibration.wait.pulse_rules": "conditions de départ de l'impulsion non remplies",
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
	},
	de: {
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
		"common.yes": "Ja",
		"common.no": "Nein",
		"calibration.indicator.automatic": "Automatische Kalibrierung",
		"calibration.indicator.requested": "Kalibrierung angefordert",
		"calibration.indicator.unknown": "Kalibrierung",
		"calibration.step.waiting": "Warten zwischen zwei Impulsen",
		"calibration.step.rest": "Ruhe vor einem Impuls",
		"calibration.step.full_power": "Impuls mit voller Leistung",
		"calibration.step.stop": "Heizung gestoppt",
		"calibration.wait.learning_blocked": "Lernen blockiert",
		"calibration.wait.quiet_night": "Warten auf eine ruhige Nacht",
		"calibration.wait.steady_setpoint": "Sollwert vor weniger als einer Stunde geändert",
		"calibration.wait.setpoint_history": "Sollwertänderungen zu diesen Stunden an den Vortagen",
		"calibration.wait.heating_cut": "Heizungsunterbrechung erwartet",
		"calibration.wait.pulse_rules": "Startbedingungen des Impulses nicht erfüllt",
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
	}
}), { t: Z } = al, ol = "background-color: var(--vtherm-surface, var(--card-background-color)); border: 1px solid var(--vtherm-border, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); display: block", sl = o`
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
`, cl = class extends Ie {
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: {
				attribute: !1,
				type: Boolean
			},
			thermostatId: { type: String },
			language: { type: String }
		};
	}
	constructor() {
		super(), this.narrow = !1, this.thermostatId = "", this.language = "";
	}
	connectedCallback() {
		super.connectedCallback(), this._syncLanguage();
	}
	get smartPiEntities() {
		let e = this.hass;
		if (e === void 0 || this.thermostatId === "") return {
			climate: void 0,
			sensor: void 0
		};
		let t = this._discovered;
		if (t !== void 0 && t.entities === e.entities && t.devices === e.devices && t.id === this.thermostatId) return t.result;
		let n = Vc(e, this.thermostatId);
		return this._discovered = {
			entities: e.entities,
			devices: e.devices,
			id: this.thermostatId,
			result: n
		}, n;
	}
	get climateState() {
		let e = this.smartPiEntities.climate;
		return e === void 0 ? void 0 : this.hass?.states[e];
	}
	get diagnostics() {
		let e = this.smartPiEntities.sensor;
		return e === void 0 ? void 0 : Uc(this.hass?.states[e]);
	}
	_takeSnapshot(e) {
		let { sensor: t, climate: n } = this.smartPiEntities;
		return {
			sensor: t === void 0 ? void 0 : e.states[t],
			climate: n === void 0 ? void 0 : e.states[n],
			unit: Qc(e),
			language: e.language,
			locale: e.locale?.language
		};
	}
	shouldUpdate(e) {
		let t = this.hass, n = e.size === 1 && e.has("hass");
		if (t === void 0) return !0;
		let r = this._takeSnapshot(t), i = this._snapshot;
		return this._snapshot = r, !n || i === void 0 || i.sensor !== r.sensor || i.climate !== r.climate || i.unit !== r.unit || i.language !== r.language || i.locale !== r.locale;
	}
	updated(e) {
		super.updated(e), e.has("hass") && this._syncLanguage();
	}
	_syncLanguage() {
		let e = this.hass?.language;
		e !== void 0 && e !== al.language && al.setLanguage(e).then(() => this.requestUpdate());
	}
	value(e) {
		return e === "—" ? E`<span class="missing"><span aria-hidden="true">${"—"}</span><span class="sr-only">${Z("common.unavailable")}</span></span>` : E`${e}`;
	}
	renderUnavailable(e) {
		return E`<h2>${e}</h2>
      <p class="note" role="status">${Z("status.unavailable")}</p>`;
	}
	renderBar(e, t) {
		if (e === void 0) return O;
		let n = Math.min(100, Math.max(0, e));
		return E`<div class="bar" role="progressbar" aria-label=${t} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${n}>
      <div style=${`width: ${n}%`}></div>
    </div>`;
	}
}, ll = [
	"discovery",
	"learning",
	"ready"
], ul = {
	discovery: "step.discovery",
	learning: "step.learning",
	ready: "step.ready"
}, dl = {
	discovery: "mdi:magnify",
	learning: "mdi:school-outline",
	ready: "mdi:check-decagram-outline"
}, fl = {
	off: {
		key: "activity.off",
		icon: "mdi:power"
	},
	"waiting for the room temperature": {
		key: "activity.no_temperature",
		icon: "mdi:thermometer-alert"
	},
	"calibration pulse": {
		key: "activity.calibration",
		icon: "mdi:tune-vertical"
	},
	"measurement pulse": {
		key: "activity.measurement",
		icon: "mdi:pulse"
	},
	"discovery cycle": {
		key: "activity.discovery",
		icon: "mdi:swap-vertical"
	},
	"power cut": {
		key: "activity.cut",
		icon: "mdi:fire-off"
	},
	"full power": {
		key: "activity.full",
		icon: "mdi:fire"
	},
	"at setpoint": {
		key: "activity.at_setpoint",
		icon: "mdi:equal"
	},
	"approaching setpoint": {
		key: "activity.approaching",
		icon: "mdi:trending-up"
	}
}, pl = {
	waiting: "calibration.step.waiting",
	rest: "calibration.step.rest",
	"full power": "calibration.step.full_power",
	stop: "calibration.step.stop"
}, ml = {
	"learning blocked": "calibration.wait.learning_blocked",
	"quiet night": "calibration.wait.quiet_night",
	"steady setpoint": "calibration.wait.steady_setpoint",
	"setpoint history": "calibration.wait.setpoint_history",
	"heating cut expected": "calibration.wait.heating_cut",
	"pulse start conditions": "calibration.wait.pulse_rules"
}, hl = {
	"in progress": "calibration.result.in_progress",
	"response confirmed": "calibration.result.confirmed",
	"readings agree": "calibration.result.readings_agree",
	"pulses done": "calibration.result.pulses_done",
	"time limit": "calibration.result.time_limit",
	cancelled: "calibration.result.cancelled"
}, gl = {
	agree: "calibration.rate.agree",
	disagree: "calibration.rate.disagree",
	"not read": "calibration.rate.not_read"
}, _l = {
	"setpoint change": "calibration.interruption.setpoint_change",
	"thermostat stopped": "calibration.interruption.stopped",
	"mode change": "calibration.interruption.mode_change",
	"learning paused": "calibration.interruption.learning_paused",
	"heating unavailable": "calibration.interruption.heating_unavailable",
	disturbance: "calibration.interruption.disturbance",
	"water temperature missing": "calibration.interruption.water_missing",
	"waiting for water sample": "calibration.interruption.water_waiting"
}, vl = {
	"not needed": "calibration.auto.not_needed",
	"waiting: 3 days after the update": "calibration.auto.waiting_update",
	"waiting: quiet night": "calibration.auto.waiting_night",
	"waiting: quiet night (response not confirmed)": "calibration.auto.waiting_night_unconfirmed",
	"waiting: quiet night (first model not measured)": "calibration.auto.waiting_night_unconfirmed",
	"in progress": "calibration.auto.in_progress",
	"attempts used": "calibration.auto.attempts_used",
	"home position unknown": "calibration.auto.position_unknown"
}, yl = {
	paused: {
		title: "wait.paused.title",
		hint: "wait.paused.hint",
		tone: "warning"
	},
	disturbance: {
		title: "wait.disturbance.title",
		hint: "wait.disturbance.hint",
		tone: "warning"
	},
	"heating unavailable": {
		title: "wait.heating_unavailable.title",
		hint: "wait.heating_unavailable.hint",
		tone: "warning"
	},
	"water temperature missing": {
		title: "wait.water_missing.title",
		hint: "wait.water_missing.hint",
		tone: "warning"
	},
	"waiting for water sample": {
		title: "wait.water_waiting.title",
		hint: "wait.water_waiting.hint",
		tone: "info"
	},
	"outdoor temperature": {
		title: "wait.outdoor.title",
		hint: "wait.outdoor.hint",
		tone: "warning"
	},
	"larger temperature changes": {
		title: "wait.larger_changes.title",
		hint: "wait.larger_changes.hint",
		tone: "info"
	},
	"clearer heating response": {
		title: "wait.clearer_response.title",
		hint: "wait.clearer_response.hint",
		tone: "info"
	},
	"night or cloudy period": {
		title: "wait.night.title",
		hint: "wait.night.hint",
		tone: "info"
	},
	"room settling": {
		title: "wait.settling.title",
		hint: "wait.settling.hint",
		tone: "info"
	},
	"confirming measurement": {
		title: "wait.confirmation.title",
		hint: "wait.confirmation.hint",
		tone: "info"
	},
	"larger indoor-outdoor difference": {
		title: "wait.gap.title",
		hint: "wait.gap.hint",
		tone: "info"
	},
	"steady setpoint": {
		title: "wait.steady_setpoint.title",
		hint: "wait.steady_setpoint.hint",
		tone: "info"
	},
	"steady heating": {
		title: "wait.steady_power.title",
		hint: "wait.steady_power.hint",
		tone: "info"
	},
	"setpoint changes": {
		title: "wait.setpoint_changes.title",
		hint: "wait.setpoint_changes.hint",
		tone: "info"
	},
	"consistent measurements": {
		title: "wait.consistent.title",
		hint: "wait.consistent.hint",
		tone: "info"
	},
	"hotter water": {
		title: "wait.hotter_water.title",
		hint: "wait.hotter_water.hint",
		tone: "info"
	},
	"next heating stop": {
		title: "wait.next_stop.title",
		hint: "wait.next_stop.hint",
		tone: "info"
	}
};
function bl(e, t) {
	switch (e) {
		case "discovery": return t === "measurement pulses" ? "stepline.discovery_pulses" : "stepline.discovery_bootstrap";
		case "learning": return "stepline.learning";
		case "ready": return "stepline.ready";
		case "to confirm": return "stepline.to_confirm";
		default: return;
	}
}
function xl(e, t) {
	return t !== void 0 && Object.hasOwn(e, t) ? e[t] : void 0;
}
// src/analysis-page.ts
var Sl = "vtherm-smartpi-history", Cl = {
	discovery: "step.discovery",
	learning: "step.learning",
	ready: "step.ready",
	"to confirm": "step.to_confirm"
}, wl = 90, Tl = class extends cl {
	static {
		this.styles = [sl, o`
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
    `];
	}
	_chartsFor(e) {
		let t = `${e}|${this.hass?.language ?? ""}`;
		if (this._charts?.key !== t) {
			let n = Zc(e, {
				a: Z("analysis.series.a"),
				b: Z("analysis.series.b"),
				stage: Z("analysis.series.stage"),
				block: Z("analysis.series.block"),
				kp: Z("analysis.series.kp"),
				ki: Z("analysis.series.ki"),
				integral: Z("analysis.series.integral")
			});
			this._charts = {
				key: t,
				charts: n
			};
		}
		return this._charts.charts;
	}
	render() {
		let e = this.smartPiEntities.sensor, t = e === void 0 ? void 0 : Jc(this.hass?.states[e]);
		if (e === void 0 || t === void 0) return E`<h1>${Z("analysis.heading")}</h1>
        <ha-card style=${ol}><div class="card-content"><p class="note" role="status">${Z("status.unavailable")}</p></div></ha-card>`;
		let n = this._chartsFor(e);
		return E`<h1>${Z("analysis.heading")}</h1>
      <div class="cards">
        <div class="summary">
          <ha-card style=${ol}>
            <vtherm-smartpi-status-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-status-widget>
          </ha-card>
          <ha-card style=${ol}>
            <vtherm-smartpi-heating-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-heating-widget>
          </ha-card>
        </div>
        <ha-card style=${ol}><div class="card-content">${this._renderModel(t)}${this._renderLearning(t)}${this._renderCalibration(t)}</div></ha-card>
        <ha-card style=${ol}>
          <div class="card-content">
            <h2>${Z("analysis.charts.model")}</h2>
            ${this._renderChart(n.model)}
            <p class="note">${Z("analysis.charts.model_note")}</p>
          </div>
        </ha-card>
        <ha-card style=${ol}>
          <div class="card-content">
            <h2>${Z("analysis.charts.regulation")}</h2>
            ${this._renderChart(n.gains)}
            <p class="note">${Z("analysis.charts.gains_note")}</p>
            ${this._renderChart(n.integral)}
            <p class="note">${Z("analysis.charts.integral_note")}</p>
          </div>
        </ha-card>
      </div>`;
	}
	_renderModel(e) {
		let t = this.hass;
		if (t === void 0) return E``;
		let n = e.tauReliable ? this._withUnit(X(e.tauHours, t, 1), "h") : E`<span class="missing">${Z("analysis.model.tau_unreliable")}</span>`;
		return E`<h2>${Z("analysis.model.title")}</h2>
      <dl>
        ${this._item("analysis.model.a", this._withUnit(X(e.a, t, 2), "°C/h"))}
        ${this._item("analysis.model.b", this._withUnit(X(e.b, t, 3), "h⁻¹"))}
        ${this._item("analysis.model.tau", n)}
        ${this._item("analysis.model.dead_time", this.value(this._duration(e.deadTimeSeconds)))}
        ${this._item("analysis.model.response", this.value(this._duration(e.responseSeconds)))}
      </dl>
      <p class="note">${Z("analysis.model.note")}</p>`;
	}
	_renderLearning(e) {
		let t = this.diagnostics?.step, n = t === void 0 ? void 0 : xl(Cl, t), r = e.blockReason === void 0 ? void 0 : xl(yl, e.blockReason), i = e.blockReason === void 0 ? Z("analysis.learning.active") : r === void 0 ? e.blockReason : Z(r.title);
		return E`<h3>${Z("analysis.learning.title")}</h3>
      <dl>
        ${this._item("analysis.learning.state", E`${i}`)}
        ${this._item("analysis.learning.step", this.value(n === void 0 ? t ?? "—" : Z(n)))}
        ${this._item("analysis.learning.count_a", this._count(e.countA, e.targetA, Z("analysis.learning.count_a")))}
        ${this._item("analysis.learning.count_b", this._count(e.countB, e.targetB, Z("analysis.learning.count_b")))}
      </dl>`;
	}
	_renderCalibration(e) {
		let t = this.hass;
		if (t === void 0) return E``;
		let n = e.calibration;
		return E`<h3>${Z("analysis.calibration.title")}</h3>
      <dl>
        ${this._item("analysis.calibration.result", this.value(this._known(hl, n.result)))}
        ${this._item("analysis.calibration.confirmed", this.value(this._yesNo(n.responseConfirmed)))}
        ${this._item("analysis.calibration.responses", this.value(X(n.responsesRead, t, 0)))}
        ${this._item("analysis.calibration.rate", this.value(this._known(gl, n.heatingRateReading)))}
        ${this._item("analysis.calibration.pulses", this.value(X(n.pulsesDone, t, 0)))}
        ${this._item("analysis.calibration.interruptions", this._interruptions(n.interruptions))}
        ${this._item("analysis.calibration.automatic", this.value(this._known(vl, n.automaticStatus)))}
        ${this._item("analysis.calibration.last", this.value(il(n.lastTime, t)))}
      </dl>
      <p class="note">${Z("analysis.calibration.note")}</p>`;
	}
	_known(e, t) {
		if (t === void 0) return "—";
		let n = xl(e, t);
		return n === void 0 ? t : Z(n);
	}
	_yesNo(e) {
		return e === void 0 ? "—" : Z(e ? "common.yes" : "common.no");
	}
	_interruptions(e) {
		let t = this.hass;
		return t === void 0 || e === void 0 ? this.value("—") : e.length === 0 ? E`${Z("analysis.calibration.no_interruptions")}` : E`<ul>
      ${e.map((e) => E`<li>${this._known(_l, e.reason)} (${il(e.at, t)})</li>`)}
    </ul>`;
	}
	_renderChart(e) {
		return E`<vtherm-smartpi-history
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
		return E`<div><dt>${Z(e)}</dt><dd>${t}</dd></div>`;
	}
	_withUnit(e, t) {
		return e === "—" ? this.value("—") : E`${e} ${t}`;
	}
	_duration(e) {
		let t = this.hass;
		if (t === void 0 || e === void 0) return "—";
		let n = e / 60;
		return n < wl ? Z("unit.minutes", { n: X(n, t, 0) }) : Z("unit.hours", { n: X(n / 60, t, 1) });
	}
	_count(e, t, n) {
		return e === void 0 ? this.value("—") : t === void 0 || t <= 0 ? E`${e}` : E`${e} / ${t}${this.renderBar(Math.min(e, t) / t * 100, n)}`;
	}
}, El = /* @__PURE__ */ new Set(["Hysteresis", "Calibration"]), Dl = 86400;
function Ol(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : void 0;
}
function kl(e) {
	return typeof e == "object" && e ? e : void 0;
}
function Al(e) {
	if (!Array.isArray(e)) return [];
	let t = [];
	for (let n of e) {
		let e = kl(n), r = Ol(e?.lu);
		if (e === void 0 || r === void 0) continue;
		let i = kl(kl(e.a)?.history), a = kl(i?.temperature), o = a?.integral_mode, s = kl(i?.control)?.phase;
		t.push({
			time: r,
			indoor: Ol(a?.indoor),
			setpoint: Ol(a?.setpoint),
			integralMode: typeof o == "string" ? o : void 0,
			phase: typeof s == "string" ? s : void 0
		});
	}
	return t;
}
function jl(e) {
	return e > 0 ? 1 : e < 0 ? -1 : 0;
}
function Ml(e, t, n) {
	let r = [...e].sort((e, t) => e.time - t.time), i = [], a, o = !1, s;
	return r.forEach((e, c) => {
		let { indoor: l, setpoint: u } = e;
		u !== void 0 && (a !== void 0 && Math.abs(u - a) >= .049999999 && (o = !0, s = void 0), a = u);
		let d = !1;
		if (o && l !== void 0 && u !== void 0) {
			let e = jl(l - u);
			s === void 0 ? (s = e, d = e === 0) : d = e !== s, d && (o = !1);
		}
		let f = Math.max(e.time, t), p = Math.min(r[c + 1]?.time ?? n, n) - f;
		p > 0 && l !== void 0 && u !== void 0 && e.integralMode !== "I:FREEZE(hvac_off)" && !(e.phase !== void 0 && El.has(e.phase)) && !o && i.push({
			seconds: p,
			error: l - u
		});
	}), i;
}
function Nl(e) {
	let t = [...e].sort((e, t) => e.value - t.value), n = t.reduce((e, t) => e + t.seconds, 0);
	if (n <= 0) return;
	let r = 0;
	for (let e of t) if (r += e.seconds, r >= n / 2) return e.value;
	return t[t.length - 1]?.value;
}
function Pl(e, t) {
	let n = Ml(e, t.start ?? t.end - 86400, t.end), r = n.reduce((e, t) => e + t.seconds, 0);
	if (r < 3600) return {
		keptSeconds: r,
		enough: !1,
		typicalDeviation: void 0,
		largestOvershoot: void 0
	};
	let i = t.cool === !0 ? -1 : 1, a = Nl(n.map((e) => ({
		value: Math.abs(e.error),
		seconds: e.seconds
	}))), o = -1e400;
	for (let e of n) o = Math.max(o, i * e.error);
	return {
		keptSeconds: r,
		enough: !0,
		typicalDeviation: a,
		largestOvershoot: o
	};
}
// src/history.ts
var Fl = 3e5, Il = 6e4, Ll = /* @__PURE__ */ new Map();
function Rl(e, t, n = Date.now()) {
	let r = Ll.get(t);
	if (r !== void 0 && n - r.at < r.ttl) return r.result;
	let i = e.callWS({
		type: "history/history_during_period",
		start_time: (/* @__PURE__ */ new Date(n - Dl * 1e3)).toISOString(),
		end_time: new Date(n).toISOString(),
		entity_ids: [t],
		minimal_response: !1,
		no_attributes: !1
	}).then((e) => Al(e?.[t])), a = {
		at: n,
		ttl: Fl,
		result: i
	};
	return Ll.set(t, a), i.catch(() => {
		Ll.get(t) === a && Ll.set(t, {
			at: n,
			ttl: Il,
			result: i
		});
	}), i;
}
// src/heating-widget.ts
var zl = class extends cl {
	static {
		this.properties = {
			...cl.properties,
			_status: { state: !0 },
			_samples: { state: !0 }
		};
	}
	static {
		this.styles = [sl, o`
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
    `];
	}
	constructor() {
		super(), this._status = "idle", this._samples = [];
	}
	willUpdate(e) {
		super.willUpdate(e), this._readHistory();
	}
	_readHistory() {
		let e = this.hass, t = this.smartPiEntities.sensor, n = this.diagnostics;
		if (e === void 0 || t === void 0 || n === void 0 || n.step === "discovery") return;
		let r = Rl(e, t);
		(r !== this._requested || t !== this._requestedSensor) && (t !== this._requestedSensor && (this._samples = []), this._requested = r, this._requestedSensor = t, this._samples.length === 0 && (this._status = "loading"), r.then((e) => {
			this._requested === r && (this._samples = e, this._status = "ready");
		}, () => {
			this._requested === r && (this._status = "error");
		}));
	}
	render() {
		let e = this.hass, t = Z("widget.heating.title");
		if (e === void 0 || this.thermostatId === "") return E``;
		let n = this.diagnostics;
		return n === void 0 ? this.renderUnavailable(t) : E`<h2>${t}</h2>
      ${this._renderPower(n)} ${this._renderDeviation(n)} ${this._renderSummary(n)}`;
	}
	_renderPower(e) {
		let t = this.hass;
		return E`<div class="power">
      <div class="row"><span>${Z("heating.power")}</span> <strong>${this.value(el(e.powerPercent, t))}</strong></div>
      ${this.renderBar(e.powerPercent, Z("heating.power"))}
    </div>`;
	}
	_renderDeviation(e) {
		let t = this.hass, n = tl(rl(e.indoor, e.setpoint), t, 1, !0);
		return E`<dl>
      <dt>${Z("heating.deviation")}</dt>
      <dd>${this.value(n)}</dd>
    </dl>`;
	}
	_renderHint() {
		let e = Z("heating.tooltip");
		return E`<span class="info" tabindex="0" role="img" title=${e} aria-label=${e}><ha-icon icon="mdi:information-outline"></ha-icon></span>`;
	}
	_renderSummary(e) {
		let t = this.hass;
		if (e.step === "discovery") return E`<p class="note">${Z("heating.after_discovery")}</p>`;
		if (this._status === "error") return E`<p class="note" role="status">${Z("heating.history_unavailable")}</p>`;
		if (this._status !== "ready") return E`<dl aria-busy="true">
        <dt>${Z("heating.typical")}</dt>
        <dd>${this.value("—")}</dd>
        <dt>${Z("heating.overshoot")}</dt>
        <dd>${this.value("—")}</dd>
      </dl>`;
		let n = Pl(this._samples, {
			end: Date.now() / 1e3,
			cool: this.climateState?.state === "cool"
		});
		if (!n.enough) return E`<p class="note" role="status">${Z("heating.not_enough")}</p>`;
		let r = n.largestOvershoot, i = r === void 0 ? "—" : Math.round(r * 10) <= 0 ? Z("heating.none") : tl(r, t, 1, !0);
		return E`<dl>
      <dt>${Z("heating.typical")} ${this._renderHint()}</dt>
      <dd>${this.value(nl(n.typicalDeviation, t))}</dd>
      <dt>${Z("heating.overshoot")} ${this._renderHint()}</dt>
      <dd>${this.value(i)}</dd>
    </dl>`;
	}
}, Bl = "vtherm_smartpi";
function Vl(e) {
	if (typeof e == "object" && e && "code" in e) {
		let t = e.code;
		return typeof t == "string" ? t : void 0;
	}
}
function Hl(e) {
	if (e instanceof Error) return e.message;
	if (typeof e == "object" && e && "message" in e) {
		let t = e.message;
		return typeof t == "string" ? t : "";
	}
	return "";
}
function Ul(e) {
	return e === void 0 || e === "" ? {} : { thermostat: e };
}
function Wl(e, t) {
	return e.callWS({
		type: `${Bl}/config/get`,
		...Ul(t)
	});
}
function Gl(e, t, n) {
	return e.callWS({
		type: `${Bl}/config/save`,
		...Ul(t),
		values: n
	});
}
function Kl(e, t, n) {
	return e.callWS({
		type: `${Bl}/config/scope`,
		thermostat: t,
		scope: n
	});
}
var ql = /* @__PURE__ */ new Map();
async function Jl(e, t, n) {
	return { ...(await e.callWS({
		type: "frontend/get_translations",
		language: t,
		category: n,
		integration: [Bl]
	})).resources };
}
function Yl(e) {
	let t = e.language, n = ql.get(t);
	if (n !== void 0) return n;
	let r = Promise.all([Jl(e, t, "options"), Jl(e, t, "selector")]).then(([e, t]) => ({ resources: {
		...e,
		...t
	} }), () => (ql.delete(t), { resources: {} }));
	return ql.set(t, r), r;
}
// src/settings-fields.ts
var Xl = [
	"essential",
	"learning_block",
	"valve",
	"water",
	"advanced"
], Zl = {
	essential: "settings.section.essential",
	learning_block: "settings.section.learning_block",
	valve: "settings.section.valve",
	water: "settings.section.water",
	advanced: "settings.section.advanced"
}, Ql = [
	"init",
	"valve_curve",
	"water_curve"
], $l = {
	smart_pi_min_valve: "valve_curve",
	smart_pi_knee_valve: "valve_curve",
	smart_pi_max_valve: "valve_curve",
	smart_pi_water_emitter: "water_curve",
	smart_pi_water_use_sensor: "water_curve",
	smart_pi_water_sensor: "water_curve"
}, eu = {
	invalid_type: "settings.error.invalid_type",
	out_of_range: "settings.error.out_of_range",
	unknown_field: "settings.error.unknown_field",
	not_available: "settings.error.not_available",
	required: "settings.error.required",
	valve_min_not_below_knee: "settings.error.valve_min_not_below_knee",
	valve_knee_not_below_max: "settings.error.valve_knee_not_below_max"
};
function tu(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = t.get(n.section) ?? [];
		e.push(n), t.set(n.section, e);
	}
	let n = Xl;
	return [...n.filter((e) => t.has(e)), ...[...t.keys()].filter((e) => !n.includes(e))].map((e) => ({
		section: e,
		fields: t.get(e) ?? []
	}));
}
function nu(e, t) {
	return e.visible_when !== void 0 && !t[e.visible_when];
}
function ru(e, t) {
	if (Object.is(e, t)) return !0;
	if (Array.isArray(e) && Array.isArray(t)) return e.length === t.length && e.every((e, n) => ru(e, t[n]));
	if (typeof e == "object" && typeof t == "object" && e !== null && t !== null && !Array.isArray(e) && !Array.isArray(t)) {
		let n = e, r = t, i = Object.keys(n);
		return i.length === Object.keys(r).length && i.every((e) => Object.hasOwn(r, e) && ru(n[e], r[e]));
	}
	return !1;
}
function iu(e, t) {
	let n = {};
	for (let [r, i] of Object.entries(t)) ru(i, e[r]) || (n[r] = i);
	return n;
}
function au(e, t) {
	if (t == null || t === "") return null;
	if (e.kind === "number") {
		let e = typeof t == "string" ? Number(t.trim()) : t;
		return typeof e == "number" && Number.isFinite(e) ? e : null;
	}
	return e.kind === "boolean" ? t === !0 : t;
}
function ou(e, t) {
	return e.unit === "temperature" ? t.config?.unit_system?.temperature : e.unit;
}
var su = 25;
function cu(e, t, n) {
	switch (e.kind) {
		case "number": {
			let n = ou(e, t), r = Tc({
				type: "number",
				key: e.key,
				...e.min === void 0 ? {} : { min: e.min },
				...e.max === void 0 ? {} : { max: e.max },
				...e.step === void 0 ? {} : { step: e.step },
				...n === void 0 ? {} : { unit: n }
			});
			return "number" in r && e.step !== void 0 && e.step >= su ? { number: {
				...r.number,
				mode: "slider"
			} } : r;
		}
		case "select": return Tc({
			type: "select",
			key: e.key,
			options: (e.options ?? []).map((e) => ({
				value: e,
				label: n(e)
			})),
			mode: "dropdown"
		});
		case "entity": return Tc({
			type: "entity",
			key: e.key,
			...e.domains === void 0 ? {} : { domains: e.domains },
			...e.device_class === void 0 ? {} : { device_classes: [e.device_class] }
		});
		default: return Tc({
			type: "boolean",
			key: e.key
		});
	}
}
function lu(e, t, n) {
	let r = $l[t.key] ?? "init";
	for (let i of [r, ...Ql.filter((e) => e !== r)]) {
		let r = e.resources[`component.${Bl}.options.step.${i}.${n}.${t.key}`];
		if (r !== void 0 && r !== "") return r;
	}
}
function uu(e, t) {
	return lu(e, t, "data") ?? t.key;
}
function du(e, t) {
	return lu(e, t, "data_description");
}
function fu(e, t, n) {
	return e.resources[`component.vtherm_smartpi.selector.${t.key}.options.${n}`] ?? n;
}
function pu(e, t) {
	return e.resources[`component.${Bl}.options.error.${t}`];
}
// src/settings-card.ts
var mu = "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z", hu = "vtherm_smartpi", gu = {
	resume: {
		service: "set_smartpi_learning",
		data: { learning_enabled: !0 }
	},
	calibrate: {
		service: "force_smartpi_calibration",
		data: {}
	},
	reset: {
		service: "reset_smartpi_learning",
		data: {}
	}
};
function Q(e) {
	return customElements.get(e) !== void 0;
}
var _u = class extends cl {
	static {
		this.properties = {
			...cl.properties,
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
		};
	}
	static {
		this.styles = [sl, o`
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
    `];
	}
	constructor() {
		super(), this._request = 0, this._retry = () => {
			this._start(this.thermostatId);
		}, this._discard = () => {
			this._state !== void 0 && (this._adopt(this._state), this._notice = void 0);
		}, this._onSave = async (e) => {
			let t = e.currentTarget;
			if (!this._dirty || this._busy || this._readOnly) return;
			let n = typeof t.actionSuccess == "function";
			n && (t.progress = !0);
			let r = await this._save();
			n && (t.progress = !1, r === "success" ? t.actionSuccess?.() : t.actionError?.());
		}, this._customize = () => {
			this._switchTo("dedicated");
		}, this._useDefaults = () => {
			this._ask(Z("settings.scope.use_defaults"), Z("settings.scope.confirm"), () => this._switchTo("global"));
		}, this._cancelConfirm = () => {
			this._confirm = void 0;
		}, this._acceptConfirm = () => {
			let e = this._confirm;
			this._confirm = void 0, e !== void 0 && e.run();
		}, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._labels = { resources: {} }, this._controls = void 0, this._loadMessage = void 0, this._notice = void 0, this._saving = !1, this._switching = !1, this._running = /* @__PURE__ */ new Set(), this._actionError = void 0, this._confirm = void 0;
	}
	connectedCallback() {
		super.connectedCallback(), Lc().then((e) => {
			this._controls = e;
		});
	}
	shouldUpdate(e) {
		let t = super.shouldUpdate(e), n = this._climateObject(), r = n !== this._seenClimate;
		return this._seenClimate = n, t || r;
	}
	willUpdate(e) {
		super.willUpdate(e);
		let t = this.hass;
		if (t !== void 0) {
			if (this._target === void 0 || this._target !== this.thermostatId) this._start(this.thermostatId);
			else if (this._labelsLanguage !== t.language) {
				this._labelsLanguage = t.language;
				let e = this._request;
				Yl(t).then((t) => {
					e === this._request && (this._labels = t);
				});
			}
		}
	}
	_start(e) {
		let t = this.hass;
		if (t === void 0) return;
		let n = ++this._request;
		this._target = e, this._labelsLanguage = t.language, this._phase = "loading", this._state = void 0, this._draft = {}, this._errors = {}, this._loadMessage = void 0, this._notice = void 0, this._actionError = void 0, this._confirm = void 0, Promise.all([Wl(t, e === "" ? void 0 : e), Yl(t)]).then(([e, t]) => {
			n === this._request && (this._labels = t, this._adopt(e), this._phase = "ready");
		}, (e) => {
			n === this._request && (this._phase = Vl(e) === "unauthorized" ? "unauthorized" : "error", this._loadMessage = Hl(e));
		});
	}
	_adopt(e) {
		this._state = e, this._draft = { ...e.values }, this._errors = {};
	}
	get _changes() {
		return this._state === void 0 ? {} : iu(this._state.values, this._draft);
	}
	get _dirty() {
		return Object.keys(this._changes).length > 0;
	}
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
		if (this._draft = {
			...this._draft,
			[e.key]: au(e, t)
		}, this._errors[e.key] !== void 0) {
			let { [e.key]: t, ...n } = this._errors;
			this._errors = n;
		}
		this._notice = void 0;
	}
	async _save() {
		let e = this.hass;
		if (e === void 0 || this._state === void 0 || this._busy) return "error";
		let t = this._changes;
		if (Object.keys(t).length === 0) return "success";
		let n = this._request;
		this._saving = !0, this._notice = void 0;
		try {
			let r = await Gl(e, this.thermostatId === "" ? void 0 : this.thermostatId, t);
			return n === this._request ? r.saved === !0 ? (this._adopt(r), "success") : (this._errors = r.errors ?? {}, "error") : "error";
		} catch (e) {
			return n === this._request && (this._notice = this._failure(e)), "error";
		} finally {
			this._saving = !1;
		}
	}
	_failure(e) {
		let t = Hl(e);
		return t === "" ? Z("settings.operation_failed") : `${Z("settings.operation_failed")} ${t}`;
	}
	async _switchTo(e) {
		let t = this.hass;
		if (t === void 0 || this.thermostatId === "" || this._switching) return;
		let n = this._request;
		this._switching = !0, this._notice = void 0;
		try {
			let r = await Kl(t, this.thermostatId, e);
			n === this._request && this._adopt(r);
		} catch (e) {
			n === this._request && (this._notice = this._failure(e));
		} finally {
			this._switching = !1;
		}
	}
	_climateObject() {
		let e = this._state?.climate_entity_id;
		return e === void 0 ? void 0 : this.hass?.states[e];
	}
	get _paused() {
		return this._climateObject()?.attributes?.specific_states?.smartpi_learning_enabled === !1;
	}
	async _run(e) {
		let t = this.hass, n = this._state?.climate_entity_id;
		if (t === void 0 || n === void 0 || this._running.has(e)) return;
		let r = gu[e];
		this._running = new Set(this._running).add(e), this._actionError = void 0;
		try {
			await t.callService(hu, r.service, {
				...r.data,
				entity_id: n
			});
		} catch (e) {
			this._actionError = this._failure(e);
		} finally {
			let t = new Set(this._running);
			t.delete(e), this._running = t;
		}
	}
	_ask(e, t, n) {
		Q("ha-dialog") ? this._confirm = {
			title: e,
			body: t,
			run: n
		} : window.confirm(t) && n();
	}
	render() {
		return E`<ha-card style=${ol} class=${this.narrow ? "narrow" : ""}>${this._renderBody()}${this._renderConfirm()}</ha-card>`;
	}
	_renderBody() {
		if (this.hass === void 0 || this._phase === "loading" || this._controls === void 0) return this._renderLoading();
		if (this._phase === "unauthorized") return E`<div class="card-content">${this._alert("warning", Z("settings.unauthorized"))}</div>`;
		if (this._phase === "error" || this._state === void 0) {
			let e = this._loadMessage === void 0 || this._loadMessage === "" ? O : E` ${this._loadMessage}`;
			return E`<div class="card-content">${this._alert("error", E`${Z("settings.unavailable")}${e}`)}</div>
        <div class="card-actions">${this._button(Z("settings.retry"), this._retry, { className: "retry" })}</div>`;
		}
		return this._renderSettings(this._state);
	}
	_renderLoading() {
		let e = Z("settings.loading");
		return E`<div class="card-content"><div class="progress" role="status">${Q("ha-spinner") ? E`<ha-spinner size="small" aria-label=${e}></ha-spinner>` : Q("ha-circular-progress") ? E`<ha-circular-progress indeterminate size="small" aria-label=${e}></ha-circular-progress>` : O}<span>${e}</span></div></div>`;
	}
	_renderSettings(e) {
		let t = tu(e.fields), n = new Set(t.flatMap((e) => e.fields.filter((e) => !nu(e, this._draft)).map((e) => e.key)));
		return E`<div class="card-content">
        ${this._renderScope(e)} ${t.map((e) => this._renderSection(e))} ${this._renderGeneralErrors(e, n)}
        ${this._renderActions(e)}
        ${this._notice === void 0 ? O : E`<p class="inline-error" role="alert">${this._notice}</p>`}
        ${this._dirty ? E`<p class="saving-note">${Z("settings.saving_note")}</p>` : O}
      </div>
      <div class="card-actions">${this._renderDiscard()} ${this._renderSave()}</div>`;
	}
	_renderScope(e) {
		if (this.thermostatId === "") {
			let t = e.thermostats_using_defaults;
			return t === void 0 ? O : E`<p class="used-by">${Z("settings.used_by", { n: t })}</p>`;
		}
		let t = e.scope === "global", n = t ? this._button(Z("settings.scope.customize"), this._customize, {
			className: "customize",
			disabled: this._busy
		}) : this._button(Z("settings.scope.use_defaults"), this._useDefaults, {
			className: "use-defaults",
			disabled: this._busy,
			plain: !0
		});
		return E`<div class="scope">
      ${this._alert("info", Z(t ? "settings.scope.global" : "settings.scope.dedicated"))}
      <div class="scope-actions">${n}</div>
    </div>`;
	}
	_renderSection(e) {
		let t = e.fields.filter((e) => !nu(e, this._draft));
		if (t.length === 0) return O;
		let n = Object.hasOwn(Zl, e.section) ? Z(Zl[e.section]) : e.section, r = E`<div class="fields">${t.map((e) => this._renderField(e))}</div>`;
		if (e.section !== "advanced") return E`<section class="section" data-section=${e.section}><h3>${n}</h3>${r}</section>`;
		let i = t.some((e) => this._errors[e.key] !== void 0);
		return Q("ha-expansion-panel") ? E`<ha-expansion-panel class="advanced" data-section=${e.section} outlined .header=${n} .expanded=${i}>${r}</ha-expansion-panel>` : E`<details class="advanced" data-section=${e.section} ?open=${i}><summary>${n}</summary>${r}</details>`;
	}
	_renderField(e) {
		let t = this.hass;
		if (t === void 0) return E``;
		let n = this._draft[e.key], r = uu(this._labels, e), i = du(this._labels, e), a = this._readOnly || this._busy, o = this._errors[e.key], s = o === void 0 ? O : E`<div class="field-error" role="alert">${this._errorText(o)}</div>`;
		if (this._controls?.loaded === !0) {
			let o = cu(e, t, (t) => fu(this._labels, e, t));
			return E`<div class="field" data-key=${e.key}>
        <ha-selector
          .hass=${t}
          .selector=${o}
          .value=${n ?? void 0}
          .label=${r}
          .helper=${i ?? ""}
          .disabled=${a}
          @value-changed=${(t) => this._onChange(e, t)}
        ></ha-selector>
        ${s}
      </div>`;
		}
		return E`<div class="field plain-field" data-key=${e.key}>${this._renderPlain(t, e, n, r, a)}${i === void 0 ? O : E`<span class="help">${i}</span>`}${s}</div>`;
	}
	_renderPlain(e, t, n, r, i) {
		let a = `field-${t.key}`;
		switch (t.kind) {
			case "boolean": return E`<label><input type="checkbox" id=${a} .checked=${n === !0} ?disabled=${i} @change=${(e) => this._setValue(t, e.target.checked)} /> ${r}</label>`;
			case "number": {
				let o = ou(t, e);
				return E`<label for=${a}>${r}${o === void 0 ? O : E` (${o})`}</label>
          <input
            type="number"
            id=${a}
            min=${t.min === void 0 ? O : String(t.min)}
            max=${t.max === void 0 ? O : String(t.max)}
            step=${t.step === void 0 ? "any" : String(t.step)}
            .value=${n == null ? "" : String(n)}
            ?disabled=${i}
            @input=${(e) => this._setValue(t, e.target.value)}
          />`;
			}
			case "select": return E`<label for=${a}>${r}</label>
          <select id=${a} ?disabled=${i} @change=${(e) => this._setValue(t, e.target.value)}>
            ${(t.options ?? []).map((e) => E`<option value=${e} ?selected=${e === n}>${fu(this._labels, t, e)}</option>`)}
          </select>`;
			default: return E`<label for=${a}>${r}</label>
          <input type="text" id=${a} .value=${typeof n == "string" ? n : ""} ?disabled=${i} @change=${(e) => this._setValue(t, e.target.value.trim())} />`;
		}
	}
	_errorText(e) {
		let t = pu(this._labels, e);
		return t === void 0 ? Object.hasOwn(eu, e) ? Z(eu[e]) : e : t;
	}
	_renderGeneralErrors(e, t) {
		let n = Object.entries(this._errors).filter(([e]) => !t.has(e));
		return n.length === 0 ? O : E`<div class="general-errors">
      ${n.map(([t, n]) => {
			let r = e.fields.find((e) => e.key === t), i = t === "base" ? "" : `${r === void 0 ? t : uu(this._labels, r)}: `;
			return this._alert("error", `${i}${this._errorText(n)}`);
		})}
    </div>`;
	}
	_renderActions(e) {
		if (this.thermostatId === "" || e.climate_entity_id === void 0) return O;
		let t = this._running, n = this._paused ? this._button(Z("settings.action.resume"), () => void this._run("resume"), {
			className: "resume",
			disabled: t.has("resume"),
			plain: !0
		}) : O, r = this._button(Z("settings.action.calibrate"), () => this._ask(Z("settings.action.calibrate"), Z("settings.action.calibrate_confirm"), () => this._run("calibrate")), {
			className: "calibrate",
			disabled: t.has("calibrate"),
			plain: !0
		}), i = this._button(Z("settings.action.reset"), () => this._ask(Z("settings.action.reset").replace(/…$/, ""), Z("settings.action.reset_confirm"), () => this._run("reset")), {
			className: "reset",
			disabled: t.has("reset"),
			plain: !0,
			danger: !0
		});
		return E`<section class="actions-block">
      <h3>${Z("settings.section.actions")}</h3>
      <div class="action-buttons">${n}${r}${i}</div>
      ${this._actionError === void 0 ? O : E`<p class="inline-error" role="alert">${this._actionError}</p>`}
    </section>`;
	}
	_renderDiscard() {
		let e = !this._dirty || this._busy;
		if (Q("ha-button")) {
			let t = Q("ha-svg-icon") ? E`<ha-svg-icon slot="start" .path=${mu}></ha-svg-icon>` : O;
			return E`<ha-button class="discard" appearance="plain" .disabled=${e} @click=${this._discard}>${t}${Z("settings.discard")}</ha-button>`;
		}
		return E`<button class="discard" ?disabled=${e} @click=${this._discard}>${Z("settings.discard")}</button>`;
	}
	_renderSave() {
		let e = !this._dirty || this._busy || this._readOnly;
		return Q("ha-progress-button") ? E`<ha-progress-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${Z("settings.save")}</ha-progress-button>` : Q("ha-button") ? E`<ha-button class="save" appearance="filled" .disabled=${e} @click=${this._onSave}>${Z("settings.save")}</ha-button>` : E`<button class="save" ?disabled=${e} @click=${this._onSave}>${Z("settings.save")}</button>`;
	}
	_button(e, t, n) {
		let r = n.disabled === !0;
		return Q("ha-button") ? E`<ha-button
        class=${n.className}
        slot=${n.slot ?? O}
        appearance=${n.plain === !0 ? "plain" : "accent"}
        variant=${n.danger === !0 ? "danger" : "brand"}
        .disabled=${r}
        @click=${() => !r && t()}
        >${e}</ha-button
      >` : E`<button class=${n.className} slot=${n.slot ?? O} ?disabled=${r} @click=${() => !r && t()}>${e}</button>`;
	}
	_alert(e, t) {
		return Q("ha-alert") ? E`<ha-alert alert-type=${e}>${t}</ha-alert>` : E`<div class="alert ${e}" role=${e === "error" ? "alert" : "status"}>${t}</div>`;
	}
	_renderConfirm() {
		let e = this._confirm;
		if (e === void 0) return O;
		let t = E`${this._button(Z("settings.cancel"), this._cancelConfirm, {
			className: "cancel",
			plain: !0,
			slot: "secondaryAction"
		})}${this._button(Z("settings.confirm"), this._acceptConfirm, {
			className: "confirm",
			slot: "primaryAction"
		})}`;
		return E`<ha-dialog .open=${!0} header-title=${e.title} .heading=${e.title} @closed=${this._cancelConfirm}>
      <p class="confirm-text">${e.body}</p>
      ${Q("ha-dialog-footer") ? E`<ha-dialog-footer slot="footer">${t}</ha-dialog-footer>` : t}
    </ha-dialog>`;
	}
}, vu = "vtherm_smartpi", yu = "set_smartpi_learning", bu = class extends cl {
	static {
		this.properties = {
			...cl.properties,
			_resuming: { state: !0 },
			_resumeError: { state: !0 }
		};
	}
	static {
		this.styles = [sl, o`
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
    `];
	}
	constructor() {
		super(), this._resume = async () => {
			let e = this.hass, t = this.smartPiEntities.climate;
			if (!(e === void 0 || t === void 0 || this._resuming)) {
				this._resuming = !0, this._resumeError = void 0;
				try {
					await e.callService(vu, yu, {
						learning_enabled: !0,
						entity_id: t
					});
				} catch (e) {
					let t = e instanceof Error && e.message !== "" ? ` ${e.message}` : "";
					this._resumeError = `${Z("resume.error")}${t}`;
				} finally {
					this._resuming = !1;
				}
			}
		}, this._resuming = !1, this._resumeError = void 0;
	}
	render() {
		let e = this.hass, t = Z("widget.status.title");
		if (e === void 0 || this.thermostatId === "") return E``;
		let n = this.diagnostics;
		return n === void 0 ? this.renderUnavailable(t) : E`<h2>${t}</h2>
      ${this._renderTrack(n)} ${this._renderProgress(n)} ${this._renderLine(n)}
      ${this._renderActivity(n)} ${this._renderCalibration(n)} ${this._renderWaiting(n)}`;
	}
	_renderTrack(e) {
		let t = e.step, n = t === "to confirm", r = n ? ll.indexOf("ready") : ll.indexOf(t);
		return E`<ol class="steps">
      ${ll.map((e, t) => {
			let i = t === r, a = i && n, o = Z(a ? "step.to_confirm" : ul[e]), s = a ? "mdi:alert-circle-outline" : t < r ? "mdi:check" : dl[e];
			return E`<li class="${i ? "current" : ""} ${a ? "warning" : ""}" aria-current=${i ? "step" : O}>
          <ha-icon icon=${s}></ha-icon><span>${o}</span>${i ? E`<span class="sr-only"> (${Z("step.current")})</span>` : O}
        </li>`;
		})}
    </ol>`;
	}
	_renderProgress(e) {
		let t = this.hass;
		if (t === void 0) return O;
		if (e.step === "discovery" && e.stage === "measurement pulses") {
			let n = X(e.pulsesDone, t, 0);
			return E`<div class="progress"><p>${Z("pulses.done", { n: n === "—" ? "—" : n })}</p></div>`;
		}
		return e.progress === void 0 ? O : E`<div class="progress">
      ${this.renderBar(e.progress, Z("progress.label"))}
      <p>${el(e.progress, t)}</p>
    </div>`;
	}
	_renderLine(e) {
		let t = bl(e.step, e.stage);
		return t === void 0 ? e.step === void 0 ? O : E`<p class="line note">${e.step}</p>` : E`<p class="line">${Z(t)}</p>`;
	}
	_renderActivity(e) {
		let t = xl(fl, e.activity), n = e.activity;
		return E`<h3>${Z("label.right_now")}</h3>
      <div class="activity ${t === void 0 ? "unknown" : ""}">
        <ha-icon icon=${t?.icon ?? "mdi:help-circle-outline"}></ha-icon>
        <span>${t === void 0 ? n === void 0 ? this.value("—") : n : Z(t.key)}</span>
      </div>`;
	}
	_renderCalibration(e) {
		let t = e.calibrationState;
		if (t === void 0 || t === "idle") return O;
		let n = e.calibrationAutomatic === void 0 ? Z("calibration.indicator.unknown") : Z(e.calibrationAutomatic ? "calibration.indicator.automatic" : "calibration.indicator.requested"), r = xl(pl, t), i = e.calibrationWaitingReason, a = i === void 0 ? void 0 : xl(ml, i), o = i === void 0 ? "" : ` (${a === void 0 ? i : Z(a)})`;
		return E`<div class="calibration">
      <ha-icon icon="mdi:tune-vertical"></ha-icon><span>${n}: ${r === void 0 ? t : Z(r)}${o}</span>
    </div>`;
	}
	_renderWaiting(e) {
		let t = e.waitingFor;
		if (t === void 0) return O;
		let n = xl(yl, t), r = n?.tone === "warning";
		return E`<div class="waiting ${r ? "warning" : ""}">
      <h3>${Z("label.waiting")}</h3>
      <div class="title">
        <ha-icon icon=${r ? "mdi:alert-outline" : "mdi:timer-sand"}></ha-icon>
        <span>${n === void 0 ? t : Z(n.title)}</span>
      </div>
      ${n === void 0 ? O : E`<p class="hint">${Z(n.hint)}</p>`} ${t === "paused" ? this._renderResume() : O}
    </div>`;
	}
	_renderResume() {
		return this.smartPiEntities.climate === void 0 ? O : E`<button type="button" ?disabled=${this._resuming} @click=${this._resume}>${Z("action.resume")}</button>
      ${this._resumeError === void 0 ? O : E`<p class="error" role="alert">${this._resumeError}</p>`}`;
	}
}, $ = "vtherm_smartpi";
function xu(e, t) {
	customElements.get(e) === void 0 && customElements.define(e, t);
}
xu("vtherm-smartpi-status-widget", bu), xu("vtherm-smartpi-heating-widget", zl), xu("vtherm-smartpi-settings", _u), xu("vtherm-smartpi-analysis", Tl), Hs(Sl), pc({
	id: $,
	translations: al,
	contributions: {
		thermostat_config: [{
			id: `${$}.tab.main`,
			title: "section.title",
			icon: "mdi:brain",
			group: "menu.group",
			component: "vtherm-smartpi-settings",
			placement: { last: !0 },
			save_actions: "component",
			visible: ({ values: e }) => e.proportional_function === "smartpi"
		}, {
			id: `${$}.tab.analysis`,
			title: "analysis.title",
			icon: "mdi:chart-line",
			placement: { after: "core.page.thermostat_overview" },
			component: "vtherm-smartpi-analysis",
			save_actions: "component",
			visible: ({ hass: e, thermostatId: t, values: n }) => Hc(e, t, n)
		}],
		general_config: [{
			id: `${$}.general.main`,
			title: "section.defaults_title",
			icon: "mdi:brain",
			group: "menu.group",
			component: "vtherm-smartpi-settings",
			placement: { last: !0 },
			save_actions: "component"
		}],
		thermostat_widget: [{
			id: `${$}.widget.status`,
			component: "vtherm-smartpi-status-widget",
			size: {
				columns: 1,
				rows: 2
			},
			placement: { after: "core.widget.alerts" },
			visible: ({ hass: e, thermostatId: t, values: n }) => Hc(e, t, n)
		}, {
			id: `${$}.widget.heating`,
			component: "vtherm-smartpi-heating-widget",
			size: {
				columns: 1,
				rows: 2
			},
			placement: { after: `${$}.widget.status` },
			visible: ({ hass: e, thermostatId: t, values: n }) => Hc(e, t, n)
		}]
	}
});
export { $ as PLUGIN_ID };
