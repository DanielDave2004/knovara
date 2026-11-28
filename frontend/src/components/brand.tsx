import {Link} from 'react-router-dom';
import {BrandLogo} from './brand-logo';
export function Brand(){return <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight text-xl"><BrandLogo className="shrink-0 text-primary"/>Knovara<span className="text-primary">.</span></Link>}
