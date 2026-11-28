import { decodeMessage } from '@shared/protocol.js'

export const P2POp = Object.freeze({
  PEER_JOIN: 0x30,
  PEER_LIST: 0x31,
  OFFER: 0x32,
  ANSWER: 0x33,
  ICE_CANDIDATE: 0x34,
})

export class P2PTransport {
  constructor(socket) {
    this.socket = socket
    this.enabled = false
    this.peers = new Map()
    this.socket.on('message', (m) => this.onSignal(m))
  }

  enable(roomId) {
    this.enabled = true
    this.socket.sendJson(P2POp.PEER_JOIN, { roomId })
  }

  disable() {
    this.enabled = false
  }

  send(message) {
    if (!this.enabled) return false
    let sent = false
    for (const pc of this.peers.values()) {
      const channel = pc._dataChannel
      if (channel?.readyState === 'open') {
        channel.send(message)
        sent = true
      }
    }
    return sent
  }

  onSignal(m) {
    if (m.opcode < P2POp.PEER_JOIN || m.opcode > P2POp.ICE_CANDIDATE) return
    try {
      const dec = new TextDecoder()
      const d = JSON.parse(dec.decode(m.payload))
      if (m.opcode === P2POp.PEER_LIST) this.connectTo(d.peerIds)
      if (m.opcode === P2POp.OFFER) this.answer(d.fromId, d.data)
      if (m.opcode === P2POp.ANSWER) this.peers.get(d.fromId)?.setRemoteDescription(d.data)
      if (m.opcode === P2POp.ICE_CANDIDATE) this.peers.get(d.fromId)?.addIceCandidate(d.data)
    } catch (error) {
      console.warn(error)
    }
  }

  connectTo(peerIds) {
    for (const peerId of peerIds) {
      if (!this.peers.has(peerId) && peerId !== this.socket.clientId) this.createPeer(peerId, true)
    }
  }

  createPeer(peerId, initiator) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    this.peers.set(peerId, pc)
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.socket.sendJson(P2POp.ICE_CANDIDATE, { targetId: peerId, fromId: this.socket.clientId, data: candidate })
    }
    pc.ondatachannel = (e) => this.openChannel(peerId, pc, e.channel)
    if (initiator) {
      pc._dataChannel = pc.createDataChannel('draw', { ordered: false, maxRetransmits: 0 })
      this.openChannel(peerId, pc, pc._dataChannel)
    }
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) this.peers.delete(peerId)
    }
    if (initiator) {
      pc.createOffer().then((offer) => pc.setLocalDescription(offer)).then(() => {
        this.socket.sendJson(P2POp.OFFER, { targetId: peerId, fromId: this.socket.clientId, data: pc.localDescription })
      })
    }
  }

  async answer(peerId, offer) {
    let pc = this.peers.get(peerId)
    if (!pc) {
      pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
      this.peers.set(peerId, pc)
      pc.onicecandidate = ({ candidate }) => {
        if (candidate) this.socket.sendJson(P2POp.ICE_CANDIDATE, { targetId: peerId, fromId: this.socket.clientId, data: candidate })
      }
      pc.ondatachannel = (e) => this.openChannel(peerId, pc, e.channel)
    }
    await pc.setRemoteDescription(offer)
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    this.socket.sendJson(P2POp.ANSWER, { targetId: peerId, fromId: this.socket.clientId, data: pc.localDescription })
  }

  openChannel(peerId, pc, channel) {
    pc._dataChannel = channel
    channel.onmessage = (e) => {
      const msg = decodeMessage(new Uint8Array(e.data))
      this.socket.emit('message', msg)
      this.socket.emit('transport', 'webrtc')
    }
  }
}
