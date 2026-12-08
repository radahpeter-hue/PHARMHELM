/** Static inventory of implemented UI, service and domain functions.
 * This is evidence for manual classification, not a call-graph or deployment proof.
 */
import ts from 'typescript';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root=process.cwd(), output=process.argv[2] || '/tmp/pharmhelm-operation-inventory.json';
const files=[];
function walk(path) { for(const dirent of readdirSync(path,{withFileTypes:true})) {
  const p=join(path,dirent.name);
  if(dirent.isDirectory()) walk(p); else if(/\.(tsx?|jsx?)$/.test(p)) files.push(p);
}}
walk(join(root,'src'));
const collections=new Set();
const operations=[];
for(const file of files.sort()) {
  const content=readFileSync(file,'utf8'), sf=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  const path=relative(root,file);
  const literals=[...content.matchAll(/\b(?:collection|doc|collectionGroup)\s*\(\s*(?:[^,]+,\s*)?['"]([A-Za-z_][A-Za-z_0-9]*)['"]/g)].map(m=>m[1]);
  for(const name of literals)collections.add(name);
  const visit=(node,parent='')=>{
    const isNamed=ts.isFunctionDeclaration(node)||ts.isMethodDeclaration(node)||ts.isArrowFunction(node)&&ts.isVariableDeclaration(node.parent);
    if(isNamed){
      const name=ts.isArrowFunction(node)?node.parent.name.getText(sf):node.name?.getText(sf);
      if(name){
        const raw=node.getText(sf), paths=[...new Set([...raw.matchAll(/\b(?:collection|doc|collectionGroup)\s*\(\s*(?:[^,]+,\s*)?['"]([A-Za-z_][A-Za-z_0-9]*)['"]/g)].map(m=>m[1]))];
        const writes=[...new Set([...raw.matchAll(/\b(runTransaction|writeBatch|setDoc|addDoc|updateDoc|deleteDoc|tx\.set|tx\.update|tx\.delete|transaction\.set|transaction\.update|transaction\.delete)\b/g)].map(m=>m[1]))];
        const reads=[...new Set([...raw.matchAll(/\b(getDoc|getDocs|onSnapshot|query|transaction\.get|tx\.get)\b/g)].map(m=>m[1]))];
        const exported=Boolean(node.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)||ts.isArrowFunction(node)&&node.parent.parent?.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword));
        operations.push({id:`OP-${String(operations.length+1).padStart(4,'0')}`,file:path,name,parent,exported,lines:[sf.getLineAndCharacterOfPosition(node.getStart(sf)).line+1,sf.getLineAndCharacterOfPosition(node.getEnd()).line+1],collections:paths,reads,writes,requiresReview:!paths.length&&(!writes.length||/firestoreService\.|\.addDocument\(|\.updateDocument\(/.test(raw))});
      }
    }
    ts.forEachChild(node,child=>visit(child,isNamed?node.name?.getText(sf)||parent:parent));
  };
  visit(sf);
}
writeFileSync(output,JSON.stringify({commit:'use git rev-parse HEAD',generatedAt:new Date().toISOString(),sourceFiles:files.length,uniqueLiteralCollections:[...collections].sort(),operations},null,2));
console.log(JSON.stringify({sourceFiles:files.length,operations:operations.length,exportedOperations:operations.filter(o=>o.exported).length,withDirectWrites:operations.filter(o=>o.writes.length).length,collections:collections.size,output}));
