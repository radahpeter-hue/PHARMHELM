import {useAuth} from '../contexts/AuthContext';
import {WelfareFundingPanel} from '../components/finance/WelfareFundingPanel';
import {canAccessWelfareFunding} from '../domain/finance/welfareOperatorAccess';

export default function WelfareFunding(){
 const {profile,hasPermission}=useAuth();
 if(!canAccessWelfareFunding(profile,hasPermission))return <p role="alert">Welfare Management access is required.</p>;
 return <div className="min-w-0 space-y-4">
  <h1 className="text-2xl font-bold text-zinc-900">Welfare Management</h1>
  <WelfareFundingPanel/>
 </div>;
}
