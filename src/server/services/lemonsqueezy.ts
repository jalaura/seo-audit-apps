import { Env } from '../index'

interface CheckoutOptions {
  orderId: string
  orderNumber: string
  email: string
  name: string
  productId?: string
  variantId?: string
}

export async function createCheckoutLink(env: Env, options: CheckoutOptions): Promise<string> {
  const { orderId, orderNumber, email, name, productId: _productId, variantId } = options

  // If no API key configured, return a placeholder
  if (!env.LEMONSQUEEZY_API_KEY) {
    console.warn('LemonSqueezy API key not configured')
    return `${env.APP_URL}/pay/${orderId}`
  }

  const response = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
    method: 'POST',
    headers: {
      'Accept': 'application/vnd.api+json',
      'Content-Type': 'application/vnd.api+json',
      'Authorization': `Bearer ${env.LEMONSQUEEZY_API_KEY}`,
    },
    body: JSON.stringify({
      data: {
        type: 'checkouts',
        attributes: {
          checkout_data: {
            email,
            name,
            custom: {
              order_id: orderId,
              order_number: orderNumber,
            },
          },
          product_options: {
            name: `Order ${orderNumber}`,
            description: 'ModelsMAGIX Photography Service',
            redirect_url: `${env.APP_URL}/dashboard?payment=success&order=${orderId}`,
          },
          checkout_options: {
            embed: false,
            media: false,
            button_color: '#d946ef',
          },
        },
        relationships: {
          store: {
            data: {
              type: 'stores',
              id: env.LEMONSQUEEZY_STORE_ID,
            },
          },
          variant: {
            data: {
              type: 'variants',
              id: variantId || env.LEMONSQUEEZY_STORE_ID, // Use default variant
            },
          },
        },
      },
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    console.error('LemonSqueezy API error:', error)
    throw new Error('Failed to create checkout')
  }

  const data = await response.json() as { data: { attributes: { url: string } } }
  return data.data.attributes.url
}

export async function getCustomer(env: Env, customerId: string) {
  const response = await fetch(`https://api.lemonsqueezy.com/v1/customers/${customerId}`, {
    headers: {
      'Accept': 'application/vnd.api+json',
      'Authorization': `Bearer ${env.LEMONSQUEEZY_API_KEY}`,
    },
  })

  if (!response.ok) {
    throw new Error('Failed to fetch customer')
  }

  return response.json()
}

export async function getOrder(env: Env, orderId: string) {
  const response = await fetch(`https://api.lemonsqueezy.com/v1/orders/${orderId}`, {
    headers: {
      'Accept': 'application/vnd.api+json',
      'Authorization': `Bearer ${env.LEMONSQUEEZY_API_KEY}`,
    },
  })

  if (!response.ok) {
    throw new Error('Failed to fetch order')
  }

  return response.json()
}
