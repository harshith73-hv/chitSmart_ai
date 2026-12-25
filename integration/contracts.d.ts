export type Intent='payment'|'history'|'pending'|'liftings'|'payoutDue'|'cancel'|'unknown'
export interface Entities {
 member?:string
 ticket?:string
 amount?:number
 method?:'cash'|'bank'|'upi'
 day?:string
 partial?:boolean
 denomination?:number
 start?:string
 period?:'previous'
}
export interface Proposal {
 version:'lab-domain-2'
 intent:Intent
 entities:Entities
 missing:string[]
 confidence:'grammar'|'clarify'
 action:'preview'|'read'|'discard'|'clarify'
}
export type Input={text:string,alternate?:string}|{confirm:string,key:string}
export interface PaymentReview extends Proposal {
 intent:'payment'
 action:'preview'
 business:string
 owner:string
 memberId:string
 expires:number
 confirm:string
 key:string
}
export type Output=Proposal & {choices?:string[],rows?:unknown[]}|PaymentReview|{simulated:true,remaining:number}
export type Ticket={member:string,name:string,due:number,value:number,start:string}
export type Business={id:string,owner:string,tickets:Record<string,Ticket>,previous?:{amount:number,paid:boolean}[]}
export type VoiceInput =
 | {step:'listen', candidates:string[], confidence?:'low'|'uncalibrated'|'high'}
 | {step:'review',text:string,ticket:string}
 | {step:'cancel'}
 | {step:'confirm',confirm:string,key:string}
export interface AuditEvent {
 version:'voice-1'
 sequence:number
 time:number
 step:VoiceInput['step']
 status:'clarify'|'read-only'|'restate'|'preview'|'simulated'|'cancelled'|'rejected'
}
export interface VoiceResult {
 event:AuditEvent
 error?:'RESTART_REVIEW'
 plan?:Proposal
 original?:string[]
 normalized?:string[]
 proposal?:PaymentReview
 output?:Output
}
export type Recognition=(audio:Uint8Array,model:'koyal',language:'te',threads:2)=>Promise<{text:string,ms:number}>
export type ConversationState={business:string,owner:string,revision:number,expires:number,phase:'idle'|'restate'|'review'}
