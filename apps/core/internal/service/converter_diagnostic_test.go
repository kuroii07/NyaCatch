package service

import (
	"context"
	"os"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestConversionFailureKeepsCauseBeforeGenericFinalLine(t *testing.T) {
	tail := appendConversionDiagnostic("", "Error writing trailer: No space left on device")
	tail = appendConversionDiagnostic(tail, "Conversion failed!")
	if !strings.Contains(tail, "No space left on device") || !strings.HasSuffix(tail, "Conversion failed!") {
		t.Fatal(tail)
	}
	tail = appendConversionDiagnostic(tail, strings.Repeat("中", 10000))
	if len(tail) > 8194 || !utf8.ValidString(tail) {
		t.Fatal("diagnostic tail is unbounded or invalid UTF-8")
	}
	if appendConversionDiagnostic(tail, "   ") != tail {
		t.Fatal("empty stderr replaced diagnostic")
	}
}

func TestRealFFmpegFailureRetainsSpecificDiagnostic(t *testing.T) {
	bin := os.Getenv("NYACATCH_TEST_FFMPEG")
	if bin == "" {
		t.Skip("NYACATCH_TEST_FFMPEG not set")
	}
	err := NewConverter(bin).execute(context.Background(), []string{"-hide_banner", "-f", "lavfi", "-i", "color=red:s=32x32:d=1", "-c:v", "nyacatch_nonexistent_encoder", "-f", "null", "-"}, 0, nil)
	if err == nil || !strings.Contains(err.Error(), "nyacatch_nonexistent_encoder") {
		t.Fatalf("specific encoder cause lost: %v", err)
	}
}
