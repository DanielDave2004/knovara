import {Link} from 'react-router-dom';
import {BrandLogo} from './brand-logo';
export function Brand(){return <Link to="/" className="flex items-center gap-2 font-bold tracking-[-.045em] text-xl"><BrandLogo className="shrink-0 text-foreground"/>Knovara</Link>}
