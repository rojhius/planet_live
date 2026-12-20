"use strict";
import("./vendor/src/index.js").then(satellite=>{window.satellite=satellite;window.dispatchEvent(new Event("satellite-ready"));}).catch(()=>{});
