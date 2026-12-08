import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_reminders.sql';
import m0002 from './0002_return_message.sql';
import m0003 from './0003_support_offer.sql';
import m0004 from './0004_outbox_record.sql';
import m0005 from './0005_outbox_newest_only.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005
    }
  }
  