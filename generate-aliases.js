'use strict';
// Run after editing index.html. Compatibility URLs preserve query strings and hashes offline.
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'));
for(const file of ["app.html","A321P2F_Checkride_Trainer.html","A321P2F_Trainer.html"])fs.writeFileSync(path.join(__dirname,file),html);
