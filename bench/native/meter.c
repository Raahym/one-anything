// meter <idle seconds> <program>: starts it, waits for its first window, then reads memory and idle CPU. Prints one JSON line.
#include <CoreGraphics/CoreGraphics.h>
#include <fcntl.h>
#include <libproc.h>
#include <mach/mach_time.h>
#include <signal.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;
static double ms(uint64_t ticks) { static mach_timebase_info_data_t t; if (!t.denom) mach_timebase_info(&t); return (double)ticks * t.numer / t.denom / 1e6; }

static int has_window(pid_t pid) {
  CFArrayRef list = CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID);
  int found = 0;
  for (CFIndex i = 0; list && i < CFArrayGetCount(list) && !found; i++) {
    CFDictionaryRef w = CFArrayGetValueAtIndex(list, i);
    int owner = 0, layer = 1; CGRect r = CGRectZero;
    CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowOwnerPID), kCFNumberIntType, &owner);
    CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowLayer), kCFNumberIntType, &layer);
    CGRectMakeWithDictionaryRepresentation(CFDictionaryGetValue(w, kCGWindowBounds), &r);
    found = owner == pid && layer == 0 && r.size.width > 200;
  }
  if (list) CFRelease(list);
  return found;
}

int main(int argc, char **argv) {
  if (argc < 3) return 2;
  int idle = atoi(argv[1]);
  pid_t pid;
  posix_spawn_file_actions_t files;
  posix_spawn_file_actions_init(&files);
  posix_spawn_file_actions_addopen(&files, 1, "/dev/null", O_WRONLY, 0);
  posix_spawn_file_actions_addopen(&files, 2, "/dev/null", O_WRONLY, 0);
  uint64_t start = mach_absolute_time();
  if (posix_spawn(&pid, argv[2], &files, NULL, argv + 2, environ)) return 1;
  double window = -1;
  while (window < 0 && ms(mach_absolute_time() - start) < 20000) {
    if (has_window(pid)) window = ms(mach_absolute_time() - start); else usleep(1000);
  }
  // Bring it to the front: an app in the background draws less, and only some apps come forward by themselves.
  char bundle[1024];
  snprintf(bundle, sizeof bundle, "%s", argv[2]);
  char *end = strstr(bundle, ".app/");
  if (end) { end[4] = 0; char *open[] = {"/usr/bin/open", bundle, NULL}; pid_t p; if (!posix_spawn(&p, open[0], NULL, NULL, open, environ)) waitpid(p, NULL, 0); }
  sleep(4);
  int front = -1;
  CFArrayRef list = CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID);
  for (CFIndex i = 0; list && i < CFArrayGetCount(list) && front < 0; i++) { // front to back
    CFDictionaryRef w = CFArrayGetValueAtIndex(list, i);
    int owner = 0, layer = 1;
    CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowOwnerPID), kCFNumberIntType, &owner);
    CFNumberGetValue(CFDictionaryGetValue(w, kCGWindowLayer), kCFNumberIntType, &layer);
    if (layer == 0) front = owner == pid;
  }
  struct rusage_info_v4 a = {0}, b = {0};
  if (proc_pid_rusage(pid, RUSAGE_INFO_V4, (rusage_info_t *)&a)) { fprintf(stderr, "it stopped on its own\n"); return 1; }
  sleep(idle);
  proc_pid_rusage(pid, RUSAGE_INFO_V4, (rusage_info_t *)&b);
  double used = ms(b.ri_user_time + b.ri_system_time - a.ri_user_time - a.ri_system_time);
  printf("{\"windowMs\":%.1f,\"startCpuMs\":%.1f,\"memoryMb\":%.2f,\"peakMb\":%.2f,\"idleCpuPercent\":%.3f,\"idleWakeups\":%.1f,\"front\":%d}\n", window,
         ms(a.ri_user_time + a.ri_system_time), b.ri_phys_footprint / 1048576.0, b.ri_lifetime_max_phys_footprint / 1048576.0, used / idle / 10,
         (double)(b.ri_interrupt_wkups + b.ri_pkg_idle_wkups - a.ri_interrupt_wkups - a.ri_pkg_idle_wkups) / idle, front);
  kill(pid, SIGKILL);
  return window < 0;
}
