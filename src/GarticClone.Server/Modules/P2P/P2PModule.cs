using GarticClone.Server.Modules.Session;
using GarticClone.Server.Protocol;
using GarticClone.Server.Protocol.Opcodes;

namespace GarticClone.Server.Modules.P2P;

public sealed record P2PPeerJoinPayload(string RoomId);
public sealed record P2PPeerListPayload(string[] PeerIds);
public sealed record P2PSignalPayload(string TargetId, string FromId, object? Data);

public sealed class P2PModule(RoomManager rooms) : IModule
{
    public const byte PeerJoin = 0x30;
    public const byte PeerList = 0x31;
    public const byte Offer = 0x32;
    public const byte Answer = 0x33;
    public const byte IceCandidate = 0x34;

    public string Name => "p2p";
    public IReadOnlyDictionary<byte, MessageHandler> Handlers { get; } = new Dictionary<byte, MessageHandler>
    {
        [PeerJoin] = ctx => Join(ctx, rooms),
        [Offer] = ctx => Relay(ctx, rooms),
        [Answer] = ctx => Relay(ctx, rooms),
        [IceCandidate] = ctx => Relay(ctx, rooms),
    };

    private static void Join(HandlerContext ctx, RoomManager rooms)
    {
        var request = ctx.Message.Payload.Length > 0
            ? JsonPayload.Decode<P2PPeerJoinPayload>(ctx.Message.Payload.Span)
            : null;
        if (request is null || !rooms.TryGetSessionRoom(ctx.Session.Id, out var room, out _)
            || !string.Equals(request.RoomId, room.RoomId, StringComparison.OrdinalIgnoreCase))
        {
            ctx.Reply(SystemOp.Error, JsonPayload.Encode(new ErrorPayload(
                "INVALID_P2P_ROOM", "Join the room before enabling P2P.", ctx.Message.Seq)));
            return;
        }

        string[] peerIds;
        lock (room.SyncRoot)
            peerIds = room.Players.Values
                .Where(p => p.IsConnected && p.SessionId != ctx.Session.Id)
                .Select(p => p.SessionId)
                .ToArray();
        ctx.Reply(PeerList, JsonPayload.Encode(new P2PPeerListPayload(peerIds)));
        foreach (var peerId in peerIds)
            NotifyPeer(ctx, peerId);
    }

    private static void NotifyPeer(HandlerContext ctx, string peerId) =>
        ctx.Services.Sessions.Get(peerId)?.Send(
            PeerList,
            JsonPayload.Encode(new P2PPeerListPayload([ctx.Session.Id])));

    private static void Relay(HandlerContext ctx, RoomManager rooms)
    {
        var signal = JsonPayload.Decode<P2PSignalPayload>(ctx.Message.Payload.Span);
        if (signal is null || signal.FromId != ctx.Session.Id
            || !rooms.TryGetSessionRoom(ctx.Session.Id, out var sourceRoom, out _)
            || !rooms.TryGetSessionRoom(signal.TargetId, out var targetRoom, out _)
            || sourceRoom.RoomId != targetRoom.RoomId)
        {
            ctx.Reply(SystemOp.Error, JsonPayload.Encode(new ErrorPayload(
                "INVALID_P2P_SIGNAL", "Signal target must be a connected peer in your room.", ctx.Message.Seq)));
            return;
        }

        ctx.Services.Sessions.Get(signal.TargetId)?.Send(ctx.Message.Opcode, ctx.Message.Payload.Span);
    }
}
