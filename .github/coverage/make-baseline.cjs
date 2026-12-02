const fs=require('node:fs'),ts=require('typescript'),{createInstrumenter}=require('istanbul-lib-instrument');
fs.mkdirSync('baseline/tests',{recursive:true});fs.mkdirSync('baseline/game',{recursive:true});
fs.writeFileSync('baseline/package.json','{"type":"module"}');
for(const name of ['game/main','game/core']){
 const file=name+'.ts',i=createInstrumenter({parserPlugins:['typescript'],esModules:true});
 const js=ts.transpileModule(i.instrumentSync(fs.readFileSync(file,'utf8'),file),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 fs.writeFileSync('baseline/'+name+'.js',js+(name==='game/main'?"\n// Test-only setup export appended after instrumentation; not counted or shipped.\nexport function fixture(type,props) { const room=world.find(r=>r.type===type || r.id===type); enter(room.id); Object.assign(player,props); return room; }\nfixture.player=()=>player;\n":''));fs.writeFileSync('baseline/'+name+'.json',JSON.stringify(i.lastFileCoverage()));
}
const original=fs.readFileSync('tests/core.test.js','utf8');
fs.writeFileSync('baseline/tests/core.test.js',original+`
import {createRequire} from 'node:module';
import {after} from 'node:test';
after(()=>{
 const r=createRequire(import.meta.url),fs=r('node:fs'),C=r('istanbul-lib-coverage'),A=r('node:assert/strict');
 const expected=r('../game/core.json'),actual=globalThis.__coverage__['game/core.ts'];
 for(const k of ['statementMap','branchMap','fnMap'])A.deepEqual(JSON.parse(JSON.stringify(actual[k])),expected[k]);
 const m=C.createCoverageMap({'game/core.ts':actual,'game/main.ts':r('../game/main.json')});
 fs.writeFileSync('baseline/model-raw.json',JSON.stringify({'game/core.ts':actual}));
 const report={scope:m.files(),total:m.getCoverageSummary().toJSON(),files:Object.fromEntries(m.files().map(f=>[f,m.fileCoverageFor(f).toSummary().toJSON()]))};
 fs.writeFileSync('baseline/report.json',JSON.stringify(report,null,2)+'\\n');
});
`);
