import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PipelineStreamHandler } from '../../src/stream-handler';
import type { AudioSender } from '../../src/stream-handler';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

class RecordingAudioSender implements AudioSender {
  audioChunks: Buffer[] = [];
  marks: string[] = [];
  clears = 0;

  async sendAudio(pcmAudio: Buffer): Promise<void> {
    this.audioChunks.push(pcmAudio);
  }

  async sendClear(): Promise<void> {
    this.clears++;
  }

  async sendMark(markName: string): Promise<void> {
    this.marks.push(markName);
  }

  async waitForMark(_markName: string): Promise<void> {
    // Not used in testing; marks resolved manually
  }
}

function makeHandler(forTwilio = true): { handler: PipelineStreamHandler; sender: RecordingAudioSender } {
  const handler = new PipelineStreamHandler(
    {} as any, // mock config
    {} as any, // mock agent
    {} as any, // mock services
    forTwilio ? 'twilio' : 'telnyx',
  );
  const sender = new RecordingAudioSender();
  (handler as any).audioSender = sender;
  (handler as any)._isSpeaking = true;
  (handler as any)._speakingStartedAt = Date.now();
  (handler as any)._firstAudioSentAt = Date.now();
  (handler as any)._aec = null;
  (handler as any)._pendingMarks = [];
  (handler as any)._firstMessageMarkCounter = 0;
  (handler as any).callId = 'call-test';
  (handler as any).metrics = null;
  return { handler, sender };
}

const CHUNK_BYTES = 1280; // matches _PREWARM_CHUNK_BYTES

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FirstMessageMarkGatedPacing (TypeScript)', () => {
  it('caps in-flight at window and bails on barge-in', async () => {
    const { handler, sender } = makeHandler(true);
    const bytes = Buffer.alloc(CHUNK_BYTES * 4);

    const task = (handler as any)._sendPacedFirstMessageBytes(bytes);

    // Allow loop to send first three chunks
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 0));
    }

    expect(sender.audioChunks.length).toBe(3);
    expect(sender.marks).toEqual(['fm_1', 'fm_2', 'fm_3']);
    expect((handler as any)._pendingMarks.length).toBe(3);

    // Simulate barge-in
    (handler as any)._isSpeaking = false;
    (handler as any)._drainPendingMarks();
    await sender.sendClear();

    const sent = await task;
    expect(sent).toBe(true);
    expect(sender.clears).toBe(1);
    expect(sender.audioChunks.length).toBe(3); // chunk 4 not sent
  });

  it('echoed mark slides window and next chunk goes out', async () => {
    const { handler, sender } = makeHandler(true);
    const bytes = Buffer.alloc(CHUNK_BYTES * 4);

    const task = (handler as any)._sendPacedFirstMessageBytes(bytes);

    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 0));
    }
    expect(sender.audioChunks.length).toBe(3);

    // Twilio echoes chunk 1 mark
    await handler.onMark('fm_1');
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 0));
    }
    expect(sender.audioChunks.length).toBe(4);

    // Drain remaining marks
    await handler.onMark('fm_2');
    await handler.onMark('fm_3');
    await handler.onMark('fm_4');
    await task;
    expect((handler as any)._pendingMarks).toEqual([]);
  });

  it('Telnyx paces via playout-time sleep', async () => {
    const { handler, sender } = makeHandler(false); // Telnyx
    const bytes = Buffer.alloc(CHUNK_BYTES * 2);

    vi.spyOn(global, 'setTimeout');
    const task = (handler as any)._sendPacedFirstMessageBytes(bytes);

    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 0));
    }
    expect(sender.audioChunks.length).toBe(2);
    expect(sender.marks.length).toBe(0);
    await task;
  });
});
