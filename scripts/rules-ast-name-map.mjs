import {readFileSync,writeFileSync} from 'node:fs';
import {compactRuleSymbols,RELEASE_RULE_OPTIONS} from './build-firestore-release-rules.mjs';

const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Pass authored rules and output TSV path.');
const names=new Map();
compactRuleSymbols(readFileSync(input,'utf8'),{...RELEASE_RULE_OPTIONS,nameMap:names});
writeFileSync(output,[...names].map(([alias,name])=>`${alias}\t${name}`).join('\n')+'\n');
