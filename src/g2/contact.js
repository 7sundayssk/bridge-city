// three's contact shadow node with one change: a hit must stand clear of the surface it starts on, so flat roads under a low sun never shade themselves.
import { RedFormat, RenderTarget, Vector2, RendererUtils, QuadMesh, Node, NodeMaterial, NodeUpdateType, UnsignedByteType } from 'three/webgpu';
import { reference, getViewPosition, interleavedGradientNoise, screenCoordinate, Fn, passTexture, uv, uniform, depthToViewZ, vec3, lightPosition, lightTargetPosition, fract, rand, mix, context, float, int, isBackgroundDepth, projectionDepth, getScreenPositionAndDepth } from 'three/tsl';
import { traceLinear } from 'three/addons/tsl/utils/traceLinear.js';
const _quadMesh = /*@__PURE__*/ new QuadMesh();
const _size = /*@__PURE__*/ new Vector2();
const _spatialOffsets = [ 0, 0.5, 0.25, 0.75 ];
let _rendererState;
class SSSNode extends Node {
	static get type() {
		return 'SSSNode';
	}
	constructor( depthNode, camera, mainLight ) {
		super( 'float' );
		this.depthNode = depthNode;
		this.maxDistance = uniform( 0.1, 'float' );
		this.thickness = uniform( 0.01, 'float' );
		this.shadowIntensity = uniform( 1.0, 'float' );
		this.quality = uniform( 0.5 );
		this.resolutionScale = 1;
		this.useTemporalFiltering = false;
		this.updateBeforeType = NodeUpdateType.FRAME;
		// private uniforms
		this._cameraViewMatrix = uniform( camera.matrixWorldInverse );
		this._cameraProjectionMatrix = uniform( camera.projectionMatrix );
		this._cameraProjectionMatrixInverse = uniform( camera.projectionMatrixInverse );
		this._cameraNear = reference( 'near', 'float', camera );
		this._cameraFar = reference( 'far', 'float', camera );
		this._resolution = uniform( new Vector2() );
		this._temporalOffset = uniform( 0 );
		this._frameId = uniform( 0 );
		this._mainLight = mainLight;
		this._camera = camera;
		this._sssRenderTarget = new RenderTarget( 1, 1, { depthBuffer: false, format: RedFormat, type: UnsignedByteType } );
		this._sssRenderTarget.texture.name = 'SSS';
		this._material = new NodeMaterial();
		this._material.name = 'SSS';
		this._textureNode = passTexture( this, this._sssRenderTarget.texture );
	}
	getTextureNode() {
		return this._textureNode;
	}
	setSize( width, height ) {
		width = Math.round( this.resolutionScale * width );
		height = Math.round( this.resolutionScale * height );
		this._resolution.value.set( width, height );
		this._sssRenderTarget.setSize( width, height );
	}
	updateBefore( frame ) {
		const { renderer } = frame;
		_rendererState = RendererUtils.resetRendererState( renderer, _rendererState );
		//
		const size = renderer.getDrawingBufferSize( _size );
		this.setSize( size.width, size.height );
		// update temporal uniforms
		if ( this.useTemporalFiltering === true ) {
			const frameId = frame.frameId;
			this._temporalOffset.value = _spatialOffsets[ frameId % 4 ];
			this._frameId = frame.frameId;
		} else {
			this._temporalOffset.value = 0;
			this._frameId = 0;
		}
		//
		_quadMesh.material = this._material;
		_quadMesh.name = 'SSS';
		// clear
		renderer.setClearColor( 0xffffff, 1 );
		// sss
		renderer.setRenderTarget( this._sssRenderTarget );
		_quadMesh.render( renderer );
		// restore
		RendererUtils.restoreRendererState( renderer, _rendererState );
	}
	setup( builder ) {
		const uvNode = uv();
		const sampleDepth = ( uv ) => projectionDepth( this.depthNode.sample( uv ).r, this._cameraNear, this._cameraFar );
		const sss = Fn( () => {
			const depth = sampleDepth( uvNode ).toVar();
			isBackgroundDepth( depth ).discard();
			// compute ray position and direction (in view-space)
			const rayStartPosition = getViewPosition( uvNode, depth, this._cameraProjectionMatrixInverse ).toVar( 'rayStartPosition' );
			const rayDirection = this._cameraViewMatrix.transformDirection( lightPosition( this._mainLight ).sub( lightTargetPosition( this._mainLight ) ) ).toConst( 'rayDirection' );
			const rayEndPosition = rayStartPosition.add( rayDirection.mul( this.maxDistance ) ).toConst( 'rayEndPosition' );
			// the ray in UV and projected depth, where it is linear, and its viewZ
			const origin = vec3( uvNode, depth ).toConst();
			const end = getScreenPositionAndDepth( rayEndPosition, this._cameraProjectionMatrix ).toConst();
			const rayZ = ( s ) => getViewPosition( mix( origin.xy, end.xy, s ), mix( origin.z, end.z, s ), this._cameraProjectionMatrixInverse ).z;
			// compute noise based ray offset
			const noise = interleavedGradientNoise( screenCoordinate );
			const offset = fract( noise.add( this._temporalOffset ) ).add( rand( uvNode.add( this._frameId ) ) ).toConst( 'offset' );
			// step by pixels of the ray
			const pixels = end.xy.sub( uvNode ).mul( this._resolution ).abs();
			const steps = int( pixels.x.max( pixels.y ).mul( this.quality.clamp() ) ).toConst();
			const result = traceLinear( this.depthNode, origin, end, {
				steps,
				parameter: ( index ) => index.add( offset ).div( float( steps ) ),
				near: this._cameraNear,
				far: this._cameraFar,
				// an occluder is at most `thickness` in front of the ray
				acceptHit: ( uv, s, raw ) => { const z = rayZ( s ), d = depthToViewZ( raw, this._cameraNear, this._cameraFar, this._camera ).sub( z ); return d.lessThan( this.thickness ).and( d.greaterThan( z.mul( z ).mul( .0012 ).add( .004 ) ) ) }
			} );
			const occlusion = result.hit.select( this.shadowIntensity, 0 );
			return occlusion.oneMinus();
		} );
		this._material.contextNode = context( builder.getSharedContext() );
		this._material.fragmentNode = sss();
		this._material.needsUpdate = true;
		return this._textureNode;
	}
	dispose() {
		super.dispose();
		this._sssRenderTarget.dispose();
		this._material.dispose();
	}
}
export default SSSNode;
export const sss = ( depthNode, camera, mainLight ) => new SSSNode( depthNode, camera, mainLight );
