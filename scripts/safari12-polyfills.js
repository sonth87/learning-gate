(function () {
  if (typeof window.globalThis === 'undefined') {
    window.globalThis = window;
  }
  try {
    new RegExp('(?<=a)b');
  } catch (e) {
    var OrigRegExp = window.RegExp;
    var PatchedRegExp = function (pattern, flags) {
      if (typeof pattern === 'string' && (pattern.indexOf('(?<=') !== -1 || pattern.indexOf('(?<!') !== -1)) {
        pattern = pattern.replace(/\(\?<[=!][^)]*\)/g, '');
      }
      return flags !== undefined ? new OrigRegExp(pattern, flags) : new OrigRegExp(pattern);
    };
    PatchedRegExp.prototype = OrigRegExp.prototype;
    window.RegExp = PatchedRegExp;
  }
  if (
    !(window.CSS && typeof window.CSS.supports === 'function' && window.CSS.supports('translate', '0'))
  ) {
    document.documentElement.className += ' no-flex-gap';
  }
  if (
    typeof IDBDatabase !== 'undefined' &&
    IDBDatabase.prototype &&
    IDBDatabase.prototype.transaction
  ) {
    var origIdbTx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (storeNames, mode) {
      var tx =
        mode !== undefined
          ? origIdbTx.call(this, storeNames, mode)
          : origIdbTx.call(this, storeNames);
      if (tx && !tx.objectStoreNames) {
        var list = Array.isArray(storeNames) ? storeNames : [storeNames];
        try {
          Object.defineProperty(tx, 'objectStoreNames', {
            value: list,
            configurable: true
          });
        } catch (e) {}
      }
      return tx;
    };
  }
  if (typeof window.BigInt === 'undefined') {
    var bi = function (v) {
      var n = Number(v);
      return isNaN(n) ? 0 : n;
    };
    bi.asUintN = function (_, n) { return Number(n) || 0; };
    bi.asIntN = function (_, n) { return Number(n) || 0; };
    window.BigInt = bi;
  }
  if (typeof DataView !== 'undefined') {
    if (!DataView.prototype.getBigUint64) {
      DataView.prototype.getBigUint64 = function () { return 0; };
    }
    if (!DataView.prototype.getBigInt64) {
      DataView.prototype.getBigInt64 = function () { return 0; };
    }
  }
  if (!Object.fromEntries) {
    Object.fromEntries = function (iter) {
      var obj = {};
      if (!iter) return obj;
      var arr = Array.from ? Array.from(iter) : iter;
      for (var i = 0; i < arr.length; i++) {
        var pair = arr[i];
        if (pair && pair.length >= 2) obj[pair[0]] = pair[1];
      }
      return obj;
    };
  }
  if (!Object.hasOwn) {
    Object.hasOwn = function (obj, prop) {
      return Object.prototype.hasOwnProperty.call(obj, prop);
    };
  }
  if (!Array.prototype.flat) {
    Array.prototype.flat = function (depth) {
      var d = depth === undefined ? 1 : Number(depth);
      var res = [];
      (function flatten(arr, cur) {
        for (var i = 0; i < arr.length; i++) {
          if (Array.isArray(arr[i]) && cur > 0) flatten(arr[i], cur - 1);
          else res.push(arr[i]);
        }
      })(this, d);
      return res;
    };
  }
  if (!Array.prototype.flatMap) {
    Array.prototype.flatMap = function (fn, thisArg) {
      return this.map(fn, thisArg).flat(1);
    };
  }
  if (!Array.prototype.at) {
    Array.prototype.at = function (n) {
      var i = Math.trunc ? Math.trunc(n) : parseInt(n, 10) || 0;
      if (i < 0) i += this.length;
      return i < 0 || i >= this.length ? undefined : this[i];
    };
  }
  if (!String.prototype.at) {
    String.prototype.at = function (n) {
      var i = Math.trunc ? Math.trunc(n) : parseInt(n, 10) || 0;
      if (i < 0) i += this.length;
      return i < 0 || i >= this.length ? undefined : this.charAt(i);
    };
  }
  if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (searchVal, replaceVal) {
      if (searchVal instanceof RegExp) {
        return this.replace(searchVal, replaceVal);
      }
      return this.split(String(searchVal)).join(String(replaceVal));
    };
  }
  if (!String.prototype.matchAll) {
    String.prototype.matchAll = function (rx) {
      var flags = rx.flags || (rx.global ? 'g' : '');
      if (flags.indexOf('g') === -1) flags += 'g';
      var clone = new RegExp(rx.source, flags);
      var str = String(this);
      var out = [];
      var m;
      while ((m = clone.exec(str)) !== null) {
        out.push(m);
        if (m[0] === '') clone.lastIndex++;
      }
      return out[Symbol.iterator] ? out[Symbol.iterator]() : out;
    };
  }
  if (!Promise.allSettled) {
    Promise.allSettled = function (promises) {
      var arr = Array.from ? Array.from(promises) : promises;
      return Promise.all(
        arr.map(function (p) {
          return Promise.resolve(p).then(
            function (value) { return { status: 'fulfilled', value: value }; },
            function (reason) { return { status: 'rejected', reason: reason }; }
          );
        })
      );
    };
  }
  if (typeof window.queueMicrotask !== 'function') {
    window.queueMicrotask = function (cb) {
      Promise.resolve().then(cb);
    };
  }
  if (typeof window.structuredClone !== 'function') {
    window.structuredClone = function sc(val) {
      if (val === null || typeof val !== 'object') return val;
      if (val instanceof Date) return new Date(val.getTime());
      if (val instanceof RegExp) return new RegExp(val.source, val.flags);
      if (typeof Map !== 'undefined' && val instanceof Map) {
        var m = new Map();
        val.forEach(function (v, k) { m.set(sc(k), sc(v)); });
        return m;
      }
      if (typeof Set !== 'undefined' && val instanceof Set) {
        var s = new Set();
        val.forEach(function (v) { s.add(sc(v)); });
        return s;
      }
      if (Array.isArray(val)) {
        var a = new Array(val.length);
        for (var i = 0; i < val.length; i++) a[i] = sc(val[i]);
        return a;
      }
      var o = {};
      for (var k in val) {
        if (Object.prototype.hasOwnProperty.call(val, k)) o[k] = sc(val[k]);
      }
      return o;
    };
  }
  if (typeof window.crypto !== 'undefined' && typeof window.crypto.randomUUID !== 'function') {
    window.crypto.randomUUID = function () {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = (Math.random() * 16) | 0;
        var v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    };
  }
  if (typeof window.matchMedia === 'function') {
    var origMM = window.matchMedia;
    window.matchMedia = function (q) {
      var mql = origMM.call(window, q);
      if (mql && !mql.addEventListener && mql.addListener) {
        mql.addEventListener = function (type, fn) {
          if (type === 'change') mql.addListener(fn);
        };
        mql.removeEventListener = function (type, fn) {
          if (type === 'change') mql.removeListener(fn);
        };
      }
      return mql;
    };
  }
  if (typeof window.ResizeObserver === 'undefined') {
    var roInstances = [];
    var notifyAllRO = function () {
      for (var i = 0; i < roInstances.length; i++) {
        roInstances[i]._check();
      }
    };
    window.addEventListener('resize', notifyAllRO);
    window.addEventListener('orientationchange', notifyAllRO);
    var RO = function (cb) {
      this._cb = cb;
      this._targets = [];
      roInstances.push(this);
    };
    RO.prototype.observe = function (el) {
      if (!el || this._targets.indexOf(el) !== -1) return;
      this._targets.push(el);
      var self = this;
      setTimeout(function () { self._check(); }, 0);
    };
    RO.prototype.unobserve = function (el) {
      var idx = this._targets.indexOf(el);
      if (idx !== -1) this._targets.splice(idx, 1);
    };
    RO.prototype.disconnect = function () {
      this._targets = [];
    };
    RO.prototype._check = function () {
      if (!this._targets.length) return;
      var entries = [];
      for (var i = 0; i < this._targets.length; i++) {
        var t = this._targets[i];
        var r = t.getBoundingClientRect ? t.getBoundingClientRect() : { width: t.offsetWidth || 0, height: t.offsetHeight || 0, top: 0, left: 0, right: 0, bottom: 0 };
        entries.push({
          target: t,
          contentRect: {
            width: r.width,
            height: r.height,
            top: r.top,
            left: r.left,
            right: r.right,
            bottom: r.bottom,
            x: r.left,
            y: r.top
          }
        });
      }
      try { this._cb(entries, this); } catch (e) {}
    };
    window.ResizeObserver = RO;
  }
  if (typeof window.IntersectionObserver === 'undefined') {
    var IO = function (cb) { this._cb = cb; };
    IO.prototype.observe = function (el) {
      var self = this;
      setTimeout(function () {
        try {
          self._cb([{ target: el, isIntersecting: true, intersectionRatio: 1 }], self);
        } catch (e) {}
      }, 0);
    };
    IO.prototype.unobserve = function () {};
    IO.prototype.disconnect = function () {};
    window.IntersectionObserver = IO;
  }
})();
