/** Hit areas for the painted attic, in a shared 480×270 world. */
export const attic = { width:480, height:270, visibleHeight:216 } as const;
export const atticMonitor = { x:242, y:103.5, width:144, height:84 } as const;
export const atticStations = {
  animali:{x:29,y:101,width:51,height:69},
  calcio:{x:311,y:172,width:108,height:36},
  atletica:{x:374,y:134,width:51,height:23},
  motori:{x:437,y:159,width:67,height:55},
  altro:{x:33,y:167,width:53,height:52},
} as const;
export const atticCurios = [
  {x:106,y:210,width:33,height:22}, {x:144,y:181,width:22,height:20},
  {x:170,y:175,width:19,height:17}, {x:69,y:204,width:26,height:24},
  {x:400,y:195,width:21,height:20}, {x:471,y:120,width:17,height:20},
] as const;
export const atticTabNames = {
  animali:"Natura", calcio:"Calcio", atletica:"Atletica", motori:"Motori", altro:"Altro",
} as const;
