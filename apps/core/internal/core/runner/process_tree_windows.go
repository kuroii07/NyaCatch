//go:build windows

package runner

import (
	"errors"
	"golang.org/x/sys/windows"
	"unsafe"
)

// Handles bind cancellation to the observed processes even if the system
// subsequently reuses a PID. Child-first order preserves the parent until last.
func ownedChildProcesses(pid int) ([]windows.Handle, error) {
	const rights = windows.PROCESS_QUERY_LIMITED_INFORMATION | windows.SYNCHRONIZE
	parent, err := windows.OpenProcess(rights, false, uint32(pid))
	if err != nil {
		return nil, err
	}
	defer windows.CloseHandle(parent)
	created := func(handle windows.Handle) (uint64, error) {
		var start, exit, kernel, user windows.Filetime
		err := windows.GetProcessTimes(handle, &start, &exit, &kernel, &user)
		return uint64(start.HighDateTime)<<32 | uint64(start.LowDateTime), err
	}
	earliest, err := created(parent)
	if err != nil {
		return nil, err
	}
	var latest windows.Filetime
	windows.GetSystemTimeAsFileTime(&latest)
	cutoff := uint64(latest.HighDateTime)<<32 | uint64(latest.LowDateTime)
	snapshot, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return nil, err
	}
	defer windows.CloseHandle(snapshot)
	entry := windows.ProcessEntry32{Size: uint32(unsafe.Sizeof(windows.ProcessEntry32{}))}
	children := make(map[uint32][]uint32)
	err = windows.Process32First(snapshot, &entry)
	for err == nil {
		children[entry.ParentProcessID] = append(children[entry.ParentProcessID], entry.ProcessID)
		err = windows.Process32Next(snapshot, &entry)
	}
	if !errors.Is(err, windows.ERROR_NO_MORE_FILES) {
		return nil, err
	}
	var handles []windows.Handle
	var failures error
	var collect func(uint32, uint64)
	collect = func(id uint32, after uint64) {
		for _, child := range children[id] {
			handle, e := windows.OpenProcess(rights|windows.PROCESS_TERMINATE, false, child)
			if e != nil {
				if !errors.Is(e, windows.ERROR_INVALID_PARAMETER) {
					failures = errors.Join(failures, e)
				}
				continue
			}
			started, e := created(handle)
			if e != nil || started < after || started > cutoff {
				windows.CloseHandle(handle)
				failures = errors.Join(failures, e)
				continue
			}
			collect(child, started)
			handles = append(handles, handle)
		}
	}
	collect(uint32(pid), earliest)
	return handles, failures
}
