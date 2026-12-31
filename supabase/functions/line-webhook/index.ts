import { required, serve } from '../_shared/serve.ts';
import { handleLine } from './handler.ts';

const secret = required('LINE_CHANNEL_SECRET');

serve((request, rpc) => handleLine(request, rpc, secret));
