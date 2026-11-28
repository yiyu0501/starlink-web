/* SGP4（近地軌道版，依 Vallado 2006 演算法；Starlink 週期都小於 225 分鐘，不需深太空項） */
const SGP4 = (() => {
  const mu = 398600.8, RE = 6378.135, xke = 60 / Math.sqrt(RE * RE * RE / mu);
  const j2 = 0.001082616, j3 = -0.00000253881, j4 = -0.00000165597, j3oj2 = j3 / j2, x2o3 = 2 / 3, TAU = Math.PI * 2;
  const vkms = RE * xke / 60;
  function init(nKozai, ecco, inclo, nodeo, argpo, mo, bstar) {
    const s = { ecco, inclo, nodeo, argpo, mo, bstar, err: 0 };
    const eccsq = ecco * ecco, omeosq = 1 - eccsq, rteosq = Math.sqrt(omeosq), cosio = Math.cos(inclo), cosio2 = cosio * cosio;
    const ak = Math.pow(xke / nKozai, x2o3), d1 = 0.75 * j2 * (3 * cosio2 - 1) / (rteosq * omeosq);
    let del = d1 / (ak * ak);
    const adel = ak * (1 - del * del - del * (1 / 3 + 134 * del * del / 81));
    del = d1 / (adel * adel);
    const no = nKozai / (1 + del); s.no = no;
    const ao = Math.pow(xke / no, x2o3), sinio = Math.sin(inclo), po = ao * omeosq, con42 = 1 - 5 * cosio2;
    s.con41 = -con42 - cosio2 - cosio2;
    const posq = po * po, rp = ao * (1 - ecco);
    s.isimp = rp < 220 / RE + 1 ? 1 : 0;
    let sfour = 78 / RE + 1, qzms24 = Math.pow((120 - 78) / RE, 4);
    const perige = (rp - 1) * RE;
    if (perige < 156) { sfour = perige < 98 ? 20 : perige - 78; qzms24 = Math.pow((120 - sfour) / RE, 4); sfour = sfour / RE + 1; }
    const pinvsq = 1 / posq, tsi = 1 / (ao - sfour);
    s.eta = ao * ecco * tsi;
    const eta = s.eta, etasq = eta * eta, eeta = ecco * eta, psisq = Math.abs(1 - etasq), coef = qzms24 * Math.pow(tsi, 4), coef1 = coef / Math.pow(psisq, 3.5);
    const cc2 = coef1 * no * (ao * (1 + 1.5 * etasq + eeta * (4 + etasq)) + 0.375 * j2 * tsi / psisq * s.con41 * (8 + 3 * etasq * (8 + etasq)));
    s.cc1 = bstar * cc2;
    const cc3 = ecco > 1e-4 ? -2 * coef * tsi * j3oj2 * no * sinio / ecco : 0;
    s.x1mth2 = 1 - cosio2;
    s.cc4 = 2 * no * coef1 * ao * omeosq * (eta * (2 + 0.5 * etasq) + ecco * (0.5 + 2 * etasq) - j2 * tsi / (ao * psisq) *
      (-3 * s.con41 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta)) + 0.75 * s.x1mth2 * (2 * etasq - eeta * (1 + etasq)) * Math.cos(2 * argpo)));
    s.cc5 = 2 * coef1 * ao * omeosq * (1 + 2.75 * (etasq + eeta) + eeta * etasq);
    const cosio4 = cosio2 * cosio2, temp1 = 1.5 * j2 * pinvsq * no, temp2 = 0.5 * temp1 * j2 * pinvsq, temp3 = -0.46875 * j4 * pinvsq * pinvsq * no;
    s.mdot = no + 0.5 * temp1 * rteosq * s.con41 + 0.0625 * temp2 * rteosq * (13 - 78 * cosio2 + 137 * cosio4);
    s.argpdot = -0.5 * temp1 * con42 + 0.0625 * temp2 * (7 - 114 * cosio2 + 395 * cosio4) + temp3 * (3 - 36 * cosio2 + 49 * cosio4);
    const xhdot1 = -temp1 * cosio;
    s.nodedot = xhdot1 + (0.5 * temp2 * (4 - 19 * cosio2) + 2 * temp3 * (3 - 7 * cosio2)) * cosio;
    s.omgcof = bstar * cc3 * Math.cos(argpo);
    s.xmcof = ecco > 1e-4 ? -x2o3 * coef * bstar / eeta : 0;
    s.nodecf = 3.5 * omeosq * xhdot1 * s.cc1;
    s.t2cof = 1.5 * s.cc1;
    s.xlcof = Math.abs(cosio + 1) > 1.5e-12 ? -0.25 * j3oj2 * sinio * (3 + 5 * cosio) / (1 + cosio) : -0.25 * j3oj2 * sinio * (3 + 5 * cosio) / 1.5e-12;
    s.aycof = -0.5 * j3oj2 * sinio;
    s.delmo = Math.pow(1 + eta * Math.cos(mo), 3);
    s.sinmao = Math.sin(mo);
    s.x7thm1 = 7 * cosio2 - 1;
    if (s.isimp !== 1) {
      const cc1sq = s.cc1 * s.cc1;
      s.d2 = 4 * ao * tsi * cc1sq;
      const temp = s.d2 * tsi * s.cc1 / 3;
      s.d3 = (17 * ao + sfour) * temp;
      s.d4 = 0.5 * temp * ao * tsi * (221 * ao + 31 * sfour) * s.cc1;
      s.t3cof = s.d2 + 2 * cc1sq;
      s.t4cof = 0.25 * (3 * s.d3 + s.cc1 * (12 * s.d2 + 10 * cc1sq));
      s.t5cof = 0.2 * (3 * s.d4 + 12 * s.cc1 * s.d3 + 6 * s.d2 * s.d2 + 15 * cc1sq * (2 * s.d2 + cc1sq));
    }
    return s;
  }
  // t：距 epoch 的分鐘數；out = [x,y,z,vx,vy,vz]（TEME，km、km/s），失敗回傳 false
  function prop(s, t, out) {
    const xmdf = s.mo + s.mdot * t, argpdf = s.argpo + s.argpdot * t, nodedf = s.nodeo + s.nodedot * t;
    let argpm = argpdf, mm = xmdf;
    const t2 = t * t;
    let nodem = nodedf + s.nodecf * t2, tempa = 1 - s.cc1 * t, tempe = s.bstar * s.cc4 * t, templ = s.t2cof * t2;
    if (s.isimp !== 1) {
      const delomg = s.omgcof * t, delm = s.xmcof * (Math.pow(1 + s.eta * Math.cos(xmdf), 3) - s.delmo), temp = delomg + delm;
      mm = xmdf + temp; argpm = argpdf - temp;
      const t3 = t2 * t, t4 = t3 * t;
      tempa = tempa - s.d2 * t2 - s.d3 * t3 - s.d4 * t4;
      tempe = tempe + s.bstar * s.cc5 * (Math.sin(mm) - s.sinmao);
      templ = templ + s.t3cof * t3 + t4 * (s.t4cof + t * s.t5cof);
    }
    const am = Math.pow(xke / s.no, x2o3) * tempa * tempa, nm = xke / Math.pow(am, 1.5);
    let em = s.ecco - tempe;
    if (em >= 1 || em < -0.001 || am < 0.95 || !isFinite(am)) return false;
    if (em < 1e-6) em = 1e-6;
    mm = mm + s.no * templ;
    let xlm = mm + argpm + nodem;
    nodem %= TAU; argpm %= TAU; xlm %= TAU; mm = (xlm - argpm - nodem) % TAU;
    const sinip = Math.sin(s.inclo), cosip = Math.cos(s.inclo);
    const axnl = em * Math.cos(argpm);
    let temp = 1 / (am * (1 - em * em));
    const aynl = em * Math.sin(argpm) + temp * s.aycof, xl = mm + argpm + nodem + temp * s.xlcof * axnl;
    const u = (xl - nodem) % TAU;
    let eo1 = u, tem5 = 9999.9, ktr = 1, sineo1 = 0, coseo1 = 0;
    while (Math.abs(tem5) >= 1e-12 && ktr <= 10) {
      sineo1 = Math.sin(eo1); coseo1 = Math.cos(eo1);
      tem5 = 1 - coseo1 * axnl - sineo1 * aynl;
      tem5 = (u - aynl * coseo1 + axnl * sineo1 - eo1) / tem5;
      if (Math.abs(tem5) >= 0.95) tem5 = tem5 > 0 ? 0.95 : -0.95;
      eo1 += tem5; ktr++;
    }
    const ecose = axnl * coseo1 + aynl * sineo1, esine = axnl * sineo1 - aynl * coseo1, el2 = axnl * axnl + aynl * aynl, pl = am * (1 - el2);
    if (pl < 0) return false;
    const rl = am * (1 - ecose), rdotl = Math.sqrt(am) * esine / rl, rvdotl = Math.sqrt(pl) / rl, betal = Math.sqrt(1 - el2);
    temp = esine / (1 + betal);
    const sinu = am / rl * (sineo1 - aynl - axnl * temp), cosu = am / rl * (coseo1 - axnl + aynl * temp);
    let su = Math.atan2(sinu, cosu);
    const sin2u = (cosu + cosu) * sinu, cos2u = 1 - 2 * sinu * sinu;
    temp = 1 / pl;
    const temp1 = 0.5 * j2 * temp, temp2 = temp1 * temp;
    const mrt = rl * (1 - 1.5 * temp2 * betal * s.con41) + 0.5 * temp1 * s.x1mth2 * cos2u;
    su = su - 0.25 * temp2 * s.x7thm1 * sin2u;
    const xnode = nodem + 1.5 * temp2 * cosip * sin2u, xinc = s.inclo + 1.5 * temp2 * cosip * sinip * cos2u;
    const mvt = rdotl - nm * temp1 * s.x1mth2 * sin2u / xke, rvdot = rvdotl + nm * temp1 * (s.x1mth2 * cos2u + 1.5 * s.con41) / xke;
    const sinsu = Math.sin(su), cossu = Math.cos(su), snod = Math.sin(xnode), cnod = Math.cos(xnode), sini = Math.sin(xinc), cosi = Math.cos(xinc);
    const xmx = -snod * cosi, xmy = cnod * cosi;
    const ux = xmx * sinsu + cnod * cossu, uy = xmy * sinsu + snod * cossu, uz = sini * sinsu;
    const vx = xmx * cossu - cnod * sinsu, vy = xmy * cossu - snod * sinsu, vz = sini * cossu;
    if (mrt < 1) return false;
    out[0] = mrt * ux * RE; out[1] = mrt * uy * RE; out[2] = mrt * uz * RE;
    out[3] = (mvt * ux + rvdot * vx) * vkms; out[4] = (mvt * uy + rvdot * vy) * vkms; out[5] = (mvt * uz + rvdot * vz) * vkms;
    return true;
  }
  return { init, prop, RE };
})();
export { SGP4 };
