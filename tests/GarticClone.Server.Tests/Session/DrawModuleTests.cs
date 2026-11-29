using System.Buffers.Binary;
using GarticClone.Server.Modules.Draw;
using GarticClone.Server.Modules.Session;
using GarticClone.Server.Protocol;
using GarticClone.Server.Protocol.Opcodes;
using GarticClone.Server.Telemetry;
using GarticClone.Server.Tests.Framework;
using GarticClone.Server.Tests.Helpers;

namespace GarticClone.Server.Tests.Session;

public class DrawModuleTests
{
    [Test("drawing uses chain-step journal, relays canonical sequence and supports fetch")]
    public async Task ChainStepRelayAndFetch()
    {
        await using var pair1 = await LoopbackConnection.CreateAsync();
        await using var pair2 = await LoopbackConnection.CreateAsync();

        var sessions = new SessionRegistry();
        var services = new ServerServices { Sessions = sessions, Bandwidth = new BandwidthMonitor() };
        var session1 = new ClientSession(pair1.Server);
        var session2 = new ClientSession(pair2.Server);
        sessions.Add(session1);
        sessions.Add(session2);

        var rooms = new RoomManager();
        var (room, _) = rooms.CreateRoom(session1.Id, "One", 2, 60);
        rooms.JoinRoom(session2.Id, room.RoomId, "Two");
        rooms.StartGame(session1.Id);
        rooms.SubmitPhase(session1.Id, "prompt");
        rooms.SubmitPhase(session2.Id, "prompt", out var drawingTransition);
        var assignment = Assert.NotNull(drawingTransition).Assignments.Single(a => a.SessionId == session1.Id).Payload;
        Assert.Equal(0u, assignment.CurrentDrawSeq);

        var dispatcher = new Dispatcher(services);
        dispatcher.RegisterModule(new DrawModule(rooms));

        byte chain = assignment.ChainId;
        const byte step = 1;
        byte[] startPayload = [0, 1, 2, 4, 0, 10, 0, 20];
        dispatcher.Dispatch(session1, MessageCodec.Encode(DrawOp.StrokeStart, startPayload));

        var relay = MessageCodec.Decode(await pair2.ReceiveAsync());
        Assert.Equal(DrawOp.StrokeStart, relay.Opcode);
        Assert.Equal(chain, relay.Payload.Span[0]);
        Assert.Equal(step, relay.Payload.Span[1]);
        Assert.Equal(1u, BinaryPrimitives.ReadUInt32BigEndian(relay.Payload.Span[2..]));
        Assert.SequenceEqual(startPayload, relay.Payload.Span[6..].ToArray());

        byte[] endPayload = [0, 1];
        dispatcher.Dispatch(session1, MessageCodec.Encode(DrawOp.StrokeEnd, endPayload));
        relay = MessageCodec.Decode(await pair2.ReceiveAsync());
        Assert.Equal(2u, BinaryPrimitives.ReadUInt32BigEndian(relay.Payload.Span[2..]));
        var ack = MessageCodec.Decode(await pair1.ReceiveAsync());
        Assert.Equal(DrawOp.DrawAck, ack.Opcode);
        Assert.Equal(2u, BinaryPrimitives.ReadUInt32BigEndian(ack.Payload.Span));

        rooms.SubmitPhase(session1.Id, string.Empty);
        rooms.SubmitPhase(session2.Id, string.Empty);
        byte[] fetch = new byte[6];
        fetch[0] = chain;
        fetch[1] = step;
        dispatcher.Dispatch(session2, MessageCodec.Encode(DrawOp.DrawFetch, fetch));

        var dump = MessageCodec.Decode(await pair2.ReceiveAsync());
        Assert.Equal(DrawOp.DrawDump, dump.Opcode);
        Assert.Equal(chain, dump.Payload.Span[0]);
        Assert.Equal(step, dump.Payload.Span[1]);
        Assert.Equal(2u, BinaryPrimitives.ReadUInt32BigEndian(dump.Payload.Span[2..]));
    }
}
