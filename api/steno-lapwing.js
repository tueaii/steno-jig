import { handleLapwing } from './lapwing.js';

export default function handler(request, response) {
  return handleLapwing(request, response, 'https://nattie.co', '/steno');
}
