package uz.mital.jumavoy;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** every ~15 minutes, when there is internet: the coming calls are taken again (a reminder made in Telegram meanwhile) */
public class SyncJob extends JobService {
  @Override public boolean onStartJob(JobParameters p) {
    CallService.start(this); // Android stopped «на связи» (memory, battery): it comes back here
    new Thread(() -> { Calls.syncNow(this); jobFinished(p, false); }, "jumavoy-calls-job").start();
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }
}
