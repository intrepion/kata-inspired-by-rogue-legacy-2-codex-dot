const {mkdtempSync,copyFileSync,cpSync,readFileSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');const {resolve,join,dirname}=require('node:path');
const {execFileSync}=require('node:child_process');
const root=resolve(__dirname,'..','..'), work=mkdtempSync(join(tmpdir(),'heirs-coverage-'));
const pins=['typescript','istanbul-lib-instrument','istanbul-lib-coverage'].map(p=>dirname(dirname(require.resolve(p+'/package.json'))));
const env={...process.env,NODE_PATH:[...new Set(pins)].join(require('node:path').delimiter)};
try {
 for (const f of ['index.html','package.json'])copyFileSync(join(root,f),join(work,f));
 cpSync(join(root,'game'),join(work,'game'),{recursive:true});
 cpSync(join(root,'tests'),join(work,'tests'),{recursive:true});
 for (const f of ['make-baseline.cjs','app-check.mjs'])copyFileSync(join(__dirname,f),join(work,f));
 const run=(args)=>execFileSync(process.execPath,args,{cwd:work,env,stdio:'inherit'});
 run(['make-baseline.cjs']);run(['--test','baseline/tests/core.test.js']);run(['--test','app-check.mjs']);
 const report=readFileSync(join(work,'baseline','ui-report.json'),'utf8');
 process.stdout.write(report);writeFileSync(join(__dirname,'coverage-report.json'),report);
} finally {rmSync(work,{recursive:true,force:true});}
