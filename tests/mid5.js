(() => { const s = __strata, S = s.S;
  S.cash = 3e9; S.un = 4; const L=[85,60,40,18]; for (let k=0;k<4;k++) { S.lv[k]=L[k]; S.stash[k]=1e5*(k+1); }
  S.liftLv=60; S.cartLv=55; S.refLv=12; S.refQ=5e6; S.bin=2e6; S.tut=9; S.earned=50; S.runs=1; S.allTime = 5e9; S.v5seen = true;
  ['g0','g1','g2','gL','gC','gR'].forEach(id=>S.auto.add(id)); S.mgr.add('g0'); S.mgr.add('gL'); S.cd.g0 = Date.now() + 100000;
  ['contracts','geode','refinery','event','manager','gems','missions','reset','supers','expedition','v5'].forEach(c => S.cards.add(c));
  s.refreshEco(); s.resize(); s.layoutOverlay();
  localHour = () => 13; skyKey = -1;
})()
