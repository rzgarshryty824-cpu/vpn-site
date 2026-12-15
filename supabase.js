const SUPABASE_URL = "https://cbhkfuzkekxvskgejmqi.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_DzGcYqqNdbXnpC_3sBgKNA_iC2-IOIT";

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);