//go:build windows

package runner

import (
	"context"
	"errors"
	"golang.org/x/sys/windows"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"time"
)

func configureCommand(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	// yt-dlp may launch ffmpeg. Cancel the owned tree before its parent exits.
	cmd.Cancel = func() error {
		if cmd.Process == nil {
			return os.ErrProcessDone
		}
		// Keep handles before taskkill can remove the parent. A timeout must
		// not leave ffmpeg running after its downloader has been killed.
		children, snapshotErr := ownedChildProcesses(cmd.Process.Pid)
		defer func() {
			for _, handle := range children {
				windows.CloseHandle(handle)
			}
		}()
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		kill := exec.CommandContext(ctx, "taskkill.exe", "/PID", strconv.Itoa(cmd.Process.Pid), "/T", "/F")
		kill.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		if err := kill.Run(); err != nil {
			var cleanupErr error
			for _, handle := range children {
				if state, waitErr := windows.WaitForSingleObject(handle, 0); waitErr == nil && state == windows.WAIT_OBJECT_0 {
					continue
				}
				if stopErr := windows.TerminateProcess(handle, 1); stopErr != nil {
					cleanupErr = errors.Join(cleanupErr, stopErr)
				} else if state, waitErr := windows.WaitForSingleObject(handle, 2000); waitErr != nil || state != windows.WAIT_OBJECT_0 {
					cleanupErr = errors.Join(cleanupErr, errors.New("child process did not exit after termination"))
				}
			}
			return errors.Join(snapshotErr, cleanupErr, cmd.Process.Kill())
		}
		return nil
	}
}
