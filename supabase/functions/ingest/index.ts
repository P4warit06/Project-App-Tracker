import { serve } from '../_shared/serve.ts';
import { handleIngest } from './handler.ts';

serve(handleIngest);
