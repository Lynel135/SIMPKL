import { NextResponse } from 'next/server';
import ImageKit from 'imagekit';

export async function GET() {
  try {
    const publicKey = process.env.IMAGEKIT_PUBLIC_KEY || '';
    const imagekit = new ImageKit({
      publicKey: publicKey,
      privateKey: process.env.IMAGEKIT_PRIVATE_KEY || '',
      urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || '',
    });

    const authenticationParameters = imagekit.getAuthenticationParameters();
    
    return NextResponse.json({
      ...authenticationParameters,
      publicKey
    });
  } catch (error: any) {
    console.error('Error generating ImageKit auth:', error);
    return NextResponse.json(
      { error: 'Failed to generate authentication parameters' },
      { status: 500 }
    );
  }
}
