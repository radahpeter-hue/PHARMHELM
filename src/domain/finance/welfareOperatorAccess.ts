import {hasAnyRole} from '../../utils/roles';

type Profile={role?:string|null;secondaryRoles?:string[]|null}|null|undefined;
const operationalRoles=['owner','CEO','CEO / MD','Finance Head','Finance Officer','Accountant',
 'HR Head','HR Support Personnel','HR Manager','Logistics Head','Transport & Logistics Personnel',
 'Logistics Manager','Procurement Head','Procurement Officer','Procurement Manager','Procurement Personnel','admin'];
const excludedRoles=['Cashier','Dispenser','Pharmacist','Branch Manager','QA Head','Marketing Head','IT Head'];

export function canAccessWelfareFunding(profile:Profile,hasPermission:(module:'finance'|'hr'|'logistics'|'procurement',level:'operate')=>boolean){
 if(!profile)return false;
 if(hasAnyRole(profile,operationalRoles))return true;
 if(hasAnyRole(profile,excludedRoles))return false;
 return (['finance','hr','logistics','procurement'] as const).some(module=>hasPermission(module,'operate'));
}
