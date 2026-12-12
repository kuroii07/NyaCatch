package service

import (
	"errors"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
)

func TestCancellationDuringEarlyValidationRetainsCauseAndCancelledMarker(t *testing.T) {
	c := NewConverter("unused")
	ctx, err := c.reserve(6501)
	if err != nil {
		t.Fatal(err)
	}
	if !c.Stop(6501) {
		t.Fatal("cancel not registered")
	}
	_, err = c.run(ctx, 6501, filepath.Join(t.TempDir(), "missing.mp4"), "mp4", "medium", nil)
	if err == nil || !strings.HasPrefix(err.Error(), "conversion cancelled:") || !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("cancellation lost original preflight cause: %v", err)
	}
}

func TestOrdinaryValidationFailureIsNotCancelledByReservationCleanup(t *testing.T) {
	c := NewConverter("unused")
	_, err := c.Start(6502, filepath.Join(t.TempDir(), "missing.mp4"), "mp4", "medium", nil)
	if err == nil || strings.Contains(err.Error(), "cancel") || !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("cleanup hid an ordinary failure: %v", err)
	}
	ctx, err := c.reserve(6502)
	if err != nil {
		t.Fatal("reservation was not released:", err)
	}
	if ctx.Err() != nil {
		t.Fatal("new reservation inherited cancellation")
	}
	c.release(6502)
}
